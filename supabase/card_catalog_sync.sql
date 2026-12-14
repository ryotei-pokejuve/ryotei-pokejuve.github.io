-- Card catalogue updates. Apply after the existing production card schema.
begin;

create table if not exists public.card_catalog_sync_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null,
  source text not null,
  sets_seen integer not null,
  cards_seen integer not null,
  sets_added integer not null,
  sets_updated integer not null,
  cards_added integer not null,
  cards_updated integer not null
);

alter table public.card_catalog_sync_runs enable row level security;
revoke all on public.card_catalog_sync_runs from public, anon, authenticated;

create table if not exists public.card_catalog_market_prices (
  card_id uuid primary key references public.cards(id) on delete cascade,
  observed_date date not null,
  price_eur numeric(12,2) not null check (price_eur > 0)
);
alter table public.card_catalog_market_prices enable row level security;
revoke all on public.card_catalog_market_prices from public, anon, authenticated;

create or replace function api.get_card_catalog_market_price(p_card_id uuid)
returns table (observed_date date, price_eur numeric)
language sql stable security definer set search_path = ''
as $$
  select p.observed_date, p.price_eur
    from public.card_catalog_market_prices p
    join public.cards c on c.id = p.card_id and c.is_active
    where p.card_id = p_card_id;
$$;
revoke execute on function api.get_card_catalog_market_price(uuid) from public;
grant execute on function api.get_card_catalog_market_price(uuid) to anon, authenticated;

-- A numbered expansion card can be listed as 1, 001, or 001/100.
create or replace function public.card_catalog_number(p_value text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  with cleaned as (
    select upper(regexp_replace(normalize(p_value, nfkc), '[[:space:]]+', '', 'g')) as value
  ), numbered as (
    select value,
      case when value ~ '^[0-9]{1,8}(/([0-9]{1,8}|[A-Z0-9]{1,8}-P))?$'
        then split_part(value, '/', 1)::integer::text
      end as numerator
    from cleaned
  )
  select case when numerator is null then value
    else lpad(numerator, greatest(3, length(numerator)), '0')
  end
  from numbered;
$$;

revoke execute on function public.card_catalog_number(text) from public, anon, authenticated;

create or replace function api.sync_card_catalog(p_source text, p_sets jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
set lock_timeout = '5s'
as $$
declare
  v_started_at timestamptz := clock_timestamp();
  v_cardcorpus_image_note constant text := 'CardCorpus CDN (direct display)';
  v_cardcorpus_image_url constant text := '^https://img[.]cardcorpus[.]com/s1/480/[0-9a-f]{32}[.]avif$';
  v_pack jsonb;
  v_card jsonb;
  v_code text;
  v_pack_name text;
  v_release_text text;
  v_release_date date;
  v_series_id text;
  v_series_name text;
  v_pack_image text;
  v_card_number text;
  v_card_name text;
  v_variant text;
  v_rarity text;
  v_card_image text;
  v_image_note text;
  v_set_order integer;
  v_tcgdex_id text;
  v_category text;
  v_illustrator text;
  v_regulation_mark text;
  v_pokedex_number integer;
  v_seen_codes text[] := '{}';
  v_seen_numbers text[];
  v_matches uuid[];
  v_set_id uuid;
  v_card_id uuid;
  v_old_name text;
  v_details public.cards;
  v_card_inserted boolean;
  v_card_changed boolean;
  v_market jsonb;
  v_refresh_catalog_image boolean;
  v_sets_seen integer;
  v_cards_seen integer := 0;
  v_sets_added integer := 0;
  v_sets_updated integer := 0;
  v_cards_added integer := 0;
  v_cards_updated integer := 0;
  v_run public.card_catalog_sync_runs%rowtype;
begin
  if p_source is null or p_source !~ '^[a-z0-9][a-z0-9._-]{0,63}$' then
    raise exception 'Invalid catalog source' using errcode = '22023';
  end if;

  if jsonb_typeof(p_sets) is distinct from 'array' then
    raise exception 'Catalog sets must be a JSON array' using errcode = '22023';
  end if;
  v_sets_seen := jsonb_array_length(p_sets);
  if v_sets_seen > 40 or pg_column_size(p_sets) > 4000000 then
    raise exception 'Catalog batch exceeds limits' using errcode = '22023';
  end if;

  -- This also serializes updates from the existing admin RPCs, which use
  -- the raw card number when checking uniqueness.
  lock table public.card_sets, public.cards in share row exclusive mode;

  for v_pack in select value from jsonb_array_elements(p_sets) loop
    v_code := nullif(btrim(v_pack ->> 'code'), '');
    v_pack_name := nullif(btrim(v_pack ->> 'name'), '');
    v_release_text := nullif(btrim(v_pack ->> 'release_date'), '');
    v_series_id := nullif(btrim(v_pack ->> 'series_id'), '');
    v_series_name := nullif(btrim(v_pack ->> 'series_name'), '');
    v_pack_image := nullif(btrim(v_pack ->> 'image_url'), '');

    if jsonb_typeof(v_pack) is distinct from 'object'
       or v_code is null or v_code !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$'
       or v_pack_name is null or length(v_pack_name) > 300
       or v_release_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       or length(v_series_id) > 80 or length(v_series_name) > 200
       or (v_pack_image is not null and
           (length(v_pack_image) > 2048 or v_pack_image !~ '^https://[^[:space:]]+$'))
       or jsonb_typeof(v_pack -> 'cards') is distinct from 'array' then
      raise exception 'Invalid catalog set: %', coalesce(v_code, '?') using errcode = '22023';
    end if;

    v_release_date := v_release_text::date;
    if lower(v_code) = any(v_seen_codes) then
      raise exception 'Duplicate catalog set: %', v_code using errcode = '22023';
    end if;
    v_seen_codes := array_append(v_seen_codes, lower(v_code));
    v_seen_numbers := '{}';

    v_cards_seen := v_cards_seen + jsonb_array_length(v_pack -> 'cards');
    if jsonb_array_length(v_pack -> 'cards') > 600 or v_cards_seen > 4000 then
      raise exception 'Catalog batch exceeds card limit' using errcode = '22023';
    end if;

    select array_agg(s.id) into v_matches
      from public.card_sets s where lower(btrim(s.code)) = lower(v_code);
    if cardinality(v_matches) > 1 then
      raise exception 'Ambiguous existing catalog set: %', v_code using errcode = '22023';
    end if;
    v_set_id := v_matches[1];

    if v_set_id is null then
      insert into public.card_sets (name, code, release_date, tcgdex_series_id, series_name, image_url)
      values (v_pack_name, v_code, v_release_date, v_series_id, v_series_name, v_pack_image)
      returning id into v_set_id;
      v_sets_added := v_sets_added + 1;
    else
      if v_pack ->> 'kind' = 'deck' and exists (
        select 1 from public.card_sets s where s.id = v_set_id
          and s.release_date is not null and v_release_date is not null and s.release_date <> v_release_date
      ) then
        raise exception 'Deck code refers to an existing product with a different release date: %', v_code
          using errcode = '22023';
      end if;
      update public.card_sets as s
      set release_date = coalesce(s.release_date, v_release_date),
          tcgdex_series_id = case when nullif(btrim(s.tcgdex_series_id), '') is null and v_series_id is not null
                   then v_series_id else s.tcgdex_series_id end,
          series_name = case when nullif(btrim(s.series_name), '') is null and v_series_name is not null
                   then v_series_name else s.series_name end,
          image_url = case when nullif(btrim(s.image_url), '') is null and v_pack_image is not null
                   then v_pack_image else s.image_url end
      where s.id = v_set_id and (
        (s.release_date is null and v_release_date is not null)
        or (nullif(btrim(s.tcgdex_series_id), '') is null and v_series_id is not null)
        or (nullif(btrim(s.series_name), '') is null and v_series_name is not null)
        or (nullif(btrim(s.image_url), '') is null and v_pack_image is not null)
      );
      if found then v_sets_updated := v_sets_updated + 1; end if;
    end if;

    for v_card in select value from jsonb_array_elements(v_pack -> 'cards') loop
      v_card_number := public.card_catalog_number(v_card ->> 'card_number');
      v_card_name := nullif(btrim(v_card ->> 'name'), '');
      v_variant := coalesce(nullif(btrim(v_card ->> 'variant'), ''), 'normal');
      v_rarity := nullif(btrim(v_card ->> 'rarity'), '');
      v_card_image := nullif(btrim(v_card ->> 'image_url'), '');
      v_image_note := nullif(btrim(v_card ->> 'image_source_note'), '');
      v_tcgdex_id := nullif(btrim(v_card ->> 'tcgdex_id'), '');
      v_category := nullif(btrim(v_card ->> 'category'), '');
      v_illustrator := nullif(btrim(v_card ->> 'illustrator'), '');
      v_regulation_mark := nullif(btrim(v_card ->> 'regulation_mark'), '');
      v_card_inserted := false;
      v_card_changed := false;
      v_set_order := null;
      v_pokedex_number := null;

      if jsonb_typeof(v_card) is distinct from 'object'
         or v_card_number is null or v_card_number !~ '^[A-Z0-9][A-Z0-9_/-]{0,39}$'
         or v_card_number = '000'
         or v_card_name is null or length(v_card_name) > 300
         or v_variant !~ '^[a-z0-9][a-z0-9_-]{0,39}$'
         or length(v_rarity) > 40 or length(v_image_note) > 500
         or length(v_tcgdex_id) > 120
         or v_category not in ('Pokemon', 'Trainer', 'Energy')
         or length(v_illustrator) > 200
         or v_regulation_mark !~ '^[A-Z]{1,3}$'
         or (v_card_image is not null and
             (length(v_card_image) > 2048 or v_card_image !~ '^https://[^[:space:]]+$')) then
        raise exception 'Invalid catalog card: %/%', v_code, coalesce(v_card_number, '?')
          using errcode = '22023';
      end if;
      if v_card ->> 'set_order' is not null then
        if (v_card ->> 'set_order') !~ '^[1-9][0-9]{0,8}$' then
          raise exception 'Invalid card order: %/%', v_code, v_card_number using errcode = '22023';
        end if;
        v_set_order := (v_card ->> 'set_order')::integer;
      end if;
      if v_card ->> 'pokedex_number' is not null then
        if (v_card ->> 'pokedex_number') !~ '^[1-9][0-9]{0,4}$' then
          raise exception 'Invalid Pokédex number: %/%', v_code, v_card_number using errcode = '22023';
        end if;
        v_pokedex_number := (v_card ->> 'pokedex_number')::integer;
        if v_pokedex_number > 32767 then
          raise exception 'Invalid Pokédex number: %/%', v_code, v_card_number using errcode = '22023';
        end if;
      end if;
      if v_card_number = any(v_seen_numbers) then
        raise exception 'Duplicate catalog card: %/%', v_code, v_card_number using errcode = '22023';
      end if;
      v_seen_numbers := array_append(v_seen_numbers, v_card_number);

      select array_agg(c.id) into v_matches
        from public.cards c
        where c.set_id = v_set_id
          and public.card_catalog_number(c.card_number) = v_card_number;
      -- Older rows can use a different variant for the same unique printing.
      -- If there are genuinely multiple variants, require an unambiguous match.
      if cardinality(v_matches) > 1 then
        select array_agg(c.id) into v_matches
          from public.cards c
          where c.id = any(v_matches)
            and coalesce(nullif(btrim(c.variant), ''), 'normal') = v_variant;
        if coalesce(cardinality(v_matches), 0) <> 1 then
          raise exception 'Ambiguous existing catalog card: %/%', v_code, v_card_number
            using errcode = '22023';
        end if;
      end if;
      v_card_id := v_matches[1];

      if v_tcgdex_id is not null and exists (
        select 1 from public.cards c where c.tcgdex_id = v_tcgdex_id and c.id is distinct from v_card_id
      ) then
        raise exception 'Existing catalog provider ID belongs to another card: %', v_tcgdex_id
          using errcode = '22023';
      end if;

      if v_card_id is null then
        insert into public.cards (
          set_id, name, card_number, rarity, variant, image_url, image_source_note, set_order, tcgdex_id,
          category, illustrator, regulation_mark, pokedex_number
        ) values (
          v_set_id, v_card_name, v_card_number, v_rarity, v_variant, v_card_image,
          case when v_card_image is not null then v_image_note end,
          v_set_order, v_tcgdex_id, v_category, v_illustrator, v_regulation_mark, v_pokedex_number
        )
        returning id into v_card_id;
        v_card_inserted := true;
        v_cards_added := v_cards_added + 1;
      else
        -- Only change a nonempty image when both references record the same CDN provenance.
        select c.name, (
          c.image_url is distinct from v_card_image
          and c.image_source_note = v_cardcorpus_image_note
          and c.image_url ~ v_cardcorpus_image_url
          and (v_card ->> 'image_source_note') = v_cardcorpus_image_note
          and (v_card ->> 'image_url') ~ v_cardcorpus_image_url
        ) into v_old_name, v_refresh_catalog_image
        from public.cards c where c.id = v_card_id;
        if public.normalize_card_name(v_old_name) is distinct from public.normalize_card_name(v_card_name) then
          if v_pack ->> 'kind' = 'promo' then
            continue; -- Ambiguous legacy promo print; do not attach any source data to it.
          end if;
          raise exception 'Catalog card name conflicts with existing card: %/%', v_code, v_card_number
            using errcode = '22023';
        end if;
        update public.cards as c
        set rarity = case when nullif(btrim(c.rarity), '') is null and v_rarity is not null
                   then v_rarity else c.rarity end,
            image_url = case
              when (nullif(btrim(c.image_url), '') is null and v_card_image is not null)
                or v_refresh_catalog_image
              then v_card_image
              else c.image_url end,
            image_source_note = case
              when nullif(btrim(c.image_source_note), '') is null
                and v_card_image is not null
                and (nullif(btrim(c.image_url), '') is null or c.image_url = v_card_image)
              then v_image_note
              else c.image_source_note end,
            set_order = coalesce(c.set_order, v_set_order),
            tcgdex_id = case when nullif(btrim(c.tcgdex_id), '') is null and v_tcgdex_id is not null
                   then v_tcgdex_id else c.tcgdex_id end,
            category = case when nullif(btrim(c.category), '') is null and v_category is not null
                   then v_category else c.category end,
            illustrator = case when nullif(btrim(c.illustrator), '') is null and v_illustrator is not null
                   then v_illustrator else c.illustrator end,
            regulation_mark = case when nullif(btrim(c.regulation_mark), '') is null and v_regulation_mark is not null
                   then v_regulation_mark else c.regulation_mark end,
            pokedex_number = coalesce(c.pokedex_number, v_pokedex_number)
        where c.id = v_card_id and (
          (nullif(btrim(c.rarity), '') is null and v_rarity is not null)
          or (nullif(btrim(c.image_url), '') is null and v_card_image is not null)
          or v_refresh_catalog_image
          or (nullif(btrim(c.image_source_note), '') is null and v_image_note is not null
              and v_card_image is not null
              and (nullif(btrim(c.image_url), '') is null or c.image_url = v_card_image))
          or (c.set_order is null and v_set_order is not null)
          or (nullif(btrim(c.tcgdex_id), '') is null and v_tcgdex_id is not null)
          or (nullif(btrim(c.category), '') is null and v_category is not null)
          or (nullif(btrim(c.illustrator), '') is null and v_illustrator is not null)
          or (nullif(btrim(c.regulation_mark), '') is null and v_regulation_mark is not null)
          or (c.pokedex_number is null and v_pokedex_number is not null)
        );
        v_card_changed := found;
      end if;

      v_details := jsonb_populate_record(null::public.cards, v_card);
      update public.cards c
      set hp = coalesce(c.hp, v_details.hp),
          stage = coalesce(nullif(c.stage, ''), v_details.stage),
          types = coalesce(nullif(c.types, '[]'), v_details.types, c.types),
          attacks = coalesce(nullif(c.attacks, '[]'), v_details.attacks, c.attacks),
          abilities = coalesce(nullif(c.abilities, '[]'), v_details.abilities, c.abilities),
          weaknesses = coalesce(nullif(c.weaknesses, '[]'), v_details.weaknesses, c.weaknesses),
          resistances = coalesce(nullif(c.resistances, '[]'), v_details.resistances, c.resistances),
          retreat = coalesce(c.retreat, v_details.retreat),
          trainer_type = coalesce(nullif(c.trainer_type, ''), v_details.trainer_type)
      where c.id = v_card_id and (
        (c.hp is null and v_details.hp is not null)
        or (nullif(c.stage, '') is null and v_details.stage is not null)
        or (nullif(c.types, '[]') is null and v_details.types is not null)
        or (nullif(c.attacks, '[]') is null and v_details.attacks is not null)
        or (nullif(c.abilities, '[]') is null and v_details.abilities is not null)
        or (nullif(c.weaknesses, '[]') is null and v_details.weaknesses is not null)
        or (nullif(c.resistances, '[]') is null and v_details.resistances is not null)
        or (c.retreat is null and v_details.retreat is not null)
        or (nullif(c.trainer_type, '') is null and v_details.trainer_type is not null)
      );
      v_card_changed := v_card_changed or found;

      v_market := v_card -> 'cardmarket';
      if v_market is not null then
        if jsonb_typeof(v_market -> 'price') is distinct from 'number'
          or (v_market ->> 'day') is null or (v_market ->> 'day') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
          raise exception 'Invalid Cardmarket quote: %/%', v_code, v_card_number using errcode = '22023';
        end if;
        insert into public.card_catalog_market_prices as p (card_id, observed_date, price_eur)
        values (v_card_id, (v_market ->> 'day')::date, (v_market ->> 'price')::numeric)
        on conflict (card_id) do update
          set observed_date = excluded.observed_date, price_eur = excluded.price_eur
          where p.observed_date <= excluded.observed_date
            and (p.observed_date, p.price_eur) is distinct from (excluded.observed_date, excluded.price_eur);
        v_card_changed := v_card_changed or found;
      end if;
      if v_card_changed and not v_card_inserted then v_cards_updated := v_cards_updated + 1; end if;
    end loop;
  end loop;

  insert into public.card_catalog_sync_runs (
    started_at, source, sets_seen, cards_seen, sets_added, sets_updated, cards_added, cards_updated
  ) values (
    v_started_at, p_source, v_sets_seen, v_cards_seen, v_sets_added, v_sets_updated, v_cards_added,
    v_cards_updated
  )
  returning * into v_run;
  return to_jsonb(v_run);
end;
$$;

revoke execute on function api.sync_card_catalog(text, jsonb) from public, anon, authenticated;
grant usage on schema api to service_role;
grant execute on function api.sync_card_catalog(text, jsonb) to service_role;

notify pgrst, 'reload schema';

commit;
