-- Run after card_catalog_sync.sql on a disposable UTF-8 PostgreSQL database:
-- psql -v ON_ERROR_STOP=1 -f supabase/test_card_catalog_sync.sql
begin;

do $test$
declare
  v_pack constant jsonb := '{
    "code": "T-Catalog-Sync", "name": "更新テストパック", "release_date": "2099-12-31",
    "series_id": "TEST", "series_name": "テスト", "cards": []
  }';
  v_reveals constant jsonb := '[
    {
      "card_number": "００１ / ８０", "name": "ピカチュウ", "variant": "normal", "rarity": "R",
      "image_url": "https://catalog.invalid/pikachu.png", "image_source_note": "fixture",
      "set_order": 1, "tcgdex_id": "T-Catalog-Sync-001", "category": "Pokemon",
      "illustrator": "Test Illustrator", "regulation_mark": "J", "pokedex_number": 25
    },
    {"card_number": "2", "name": "きずぐすり", "set_order": 2}
  ]';
  v_result jsonb;
  v_set_id uuid;
  v_manual_card_id uuid;
  v_card public.cards%rowtype;
  v_runs bigint;
begin
  if has_function_privilege('anon', 'api.sync_card_catalog(text,jsonb)', 'EXECUTE')
     or has_function_privilege('authenticated', 'api.sync_card_catalog(text,jsonb)', 'EXECUTE')
     or not has_function_privilege('service_role', 'api.sync_card_catalog(text,jsonb)', 'EXECUTE')
     or has_table_privilege('anon', 'public.card_catalog_sync_runs', 'SELECT')
     or has_table_privilege('authenticated', 'public.card_catalog_sync_runs', 'SELECT') then
    raise exception 'Catalog updater grants are incorrect';
  end if;

  v_result := api.sync_card_catalog('pg-catalog-test', jsonb_build_array(v_pack - 'release_date'));
  if (v_result ->> 'sets_added')::integer <> 1 or (v_result ->> 'cards_seen')::integer <> 0 then
    raise exception 'Metadata-only pack was not accepted: %', v_result;
  end if;
  select id into strict v_set_id
    from public.card_sets where code = 'T-Catalog-Sync' and release_date is null;

  -- Simulate an earlier manual/listing entry using a different number format and print variant.
  update public.card_sets set code = lower(code), name = '手動パック名' where id = v_set_id;
  insert into public.cards (
    set_id, name, card_number, rarity, variant, image_url, image_source_note, illustrator
  ) values (
    v_set_id, 'ピカチュウ', '1/80', 'RR', 'holo', 'https://catalog.invalid/manual.png', 'manual',
    'Manual Illustrator'
  ) returning id into v_manual_card_id;

  v_result := api.sync_card_catalog('pg-catalog-test', jsonb_build_array(
    v_pack || jsonb_build_object('cards', v_reveals)
  ));
  if (v_result ->> 'sets_added')::integer <> 0 or (v_result ->> 'sets_updated')::integer <> 1
     or (v_result ->> 'cards_seen')::integer <> 2
     or (v_result ->> 'cards_added')::integer <> 1 or (v_result ->> 'cards_updated')::integer <> 1
     or (select count(*) from public.cards where set_id = v_set_id) <> 2 then
    raise exception 'Reveal import did not fill fields while deduplicating: %', v_result;
  end if;
  select * into strict v_card from public.cards where id = v_manual_card_id;
  if v_card.card_number <> '1/80' or v_card.variant <> 'holo' or v_card.rarity <> 'RR'
     or v_card.image_url <> 'https://catalog.invalid/manual.png' or v_card.image_source_note <> 'manual'
     or v_card.illustrator <> 'Manual Illustrator' or v_card.set_order is distinct from 1
     or v_card.category is distinct from 'Pokemon' or v_card.regulation_mark is distinct from 'J'
     or v_card.pokedex_number is distinct from 25
     or v_card.tcgdex_id is distinct from 'T-Catalog-Sync-001'
     or (select name from public.card_sets where id = v_set_id) <> '手動パック名'
     or (select release_date from public.card_sets where id = v_set_id) is distinct from date '2099-12-31' then
    raise exception 'Existing manual data was replaced or blank fields were not filled';
  end if;
  if not exists (
    select 1 from public.cards
    where set_id = v_set_id and card_number = '002' and name = 'きずぐすり' and is_active
  ) then
    raise exception 'The new reveal is missing';
  end if;

  v_result := api.sync_card_catalog('pg-catalog-test', jsonb_build_array(
    v_pack || jsonb_build_object('cards', v_reveals)
  ));
  if (v_result ->> 'sets_added')::integer <> 0 or (v_result ->> 'sets_updated')::integer <> 0
     or (v_result ->> 'cards_added')::integer <> 0 or (v_result ->> 'cards_updated')::integer <> 0 then
    raise exception 'Exact retry changed data: %', v_result;
  end if;

  v_result := api.sync_card_catalog('pg-catalog-test', jsonb_build_array(
    v_pack || jsonb_build_object('cards', jsonb_build_array(v_reveals -> 1))
  ));
  if (select count(*) from public.cards where set_id = v_set_id) <> 2 then
    raise exception 'After a partial upstream listing, previously stored cards were lost';
  end if;

  select count(*) into v_runs from public.card_catalog_sync_runs where source = 'pg-catalog-test';
  if v_runs <> 4 then
    raise exception 'Run history did not record successful and unchanged jobs';
  end if;
  begin
    perform api.sync_card_catalog('pg-catalog-test', jsonb_build_array(
      v_pack || '{"code":"T-Catalog-Failed-New"}'::jsonb,
      v_pack || '{"cards":[{"card_number":"003","name":"未登録"},
                           {"card_number":"003/080","name":"重複"}]}'::jsonb
    ));
    raise exception 'A malformed batch unexpectedly succeeded';
  exception when invalid_parameter_value then
    if sqlerrm not like 'Duplicate catalog card:%' then raise; end if;
  end;
  if exists (select 1 from public.card_sets where code = 'T-Catalog-Failed-New')
     or exists (select 1 from public.cards where set_id = v_set_id and card_number = '003')
     or (select count(*) from public.card_catalog_sync_runs where source = 'pg-catalog-test') <> v_runs then
    raise exception 'A malformed batch left a partial change';
  end if;

  begin
    perform api.sync_card_catalog('pg-catalog-test', jsonb_build_array(
      v_pack || '{"cards":[{"card_number":"003","name":"別カード","tcgdex_id":"T-Catalog-Sync-001"}]}'::jsonb
    ));
    raise exception 'A reused provider ID unexpectedly succeeded';
  exception when invalid_parameter_value then
    if sqlerrm not like 'Existing catalog provider ID%' then raise; end if;
  end;
end;
$test$;

do $test$
declare
  v_source constant text := 'CardCorpus CDN (direct display)';
  v_old_url constant text := 'https://img.cardcorpus.com/s1/480/11111111111111111111111111111111.avif';
  v_new_url constant text := 'https://img.cardcorpus.com/s1/480/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.avif';
  v_other_url constant text := 'https://images.scrydex.com/pokemon/fixture/medium';
  v_set_id uuid;
  v_card_id uuid;
  v_payload jsonb;
  v_result jsonb;
begin
  insert into public.card_sets (code, name) values ('T-Catalog-Cdn-Test', '画像テスト')
  returning id into v_set_id;
  insert into public.cards (set_id, card_number, name, variant, image_url, image_source_note)
  values
    (v_set_id, '001', '画像１', 'normal', null, null),
    (v_set_id, '002', '画像２', 'normal', v_old_url, v_source),
    (v_set_id, '003', '画像３', 'normal', v_old_url, 'manual'),
    (v_set_id, '004', '画像４', 'normal', v_other_url, v_source),
    (v_set_id, '005', '画像５', 'normal', v_old_url, v_source),
    (v_set_id, '006', '画像６', 'normal', v_old_url, v_source);
  select id into strict v_card_id from public.cards where set_id = v_set_id and card_number = '002';

  select jsonb_build_array(jsonb_build_object(
    'code', 'T-Catalog-Cdn-Test', 'name', '画像テスト',
    'cards', jsonb_agg(jsonb_build_object(
      'card_number', item.card_number, 'name', item.name, 'image_url', item.url, 'image_source_note', item.source
    ))
  )) into v_payload
  from (values
    ('001', '画像１', v_new_url, v_source),
    ('002', '画像２', v_new_url, v_source),
    ('003', '画像３', v_new_url, v_source),
    ('004', '画像４', v_new_url, v_source),
    ('005', '画像５', v_other_url, v_source),
    ('006', '画像６', v_new_url, v_source || ' ')
  ) as item(card_number, name, url, source);

  v_result := api.sync_card_catalog('pg-catalog-image-test', v_payload);
  if (v_result ->> 'cards_updated')::integer <> 2 or (v_result ->> 'cards_added')::integer <> 0 then
    raise exception 'Only a blank image and a previously imported CDN image should change: %', v_result;
  end if;
  if not exists (
    select from public.cards where id = v_card_id and image_url = v_new_url
  ) or exists (
    select
    from (values
      ('001', v_new_url, v_source),
      ('002', v_new_url, v_source),
      ('003', v_old_url, 'manual'),
      ('004', v_other_url, v_source),
      ('005', v_old_url, v_source),
      ('006', v_old_url, v_source)
    ) as expected(card_number, url, source)
    left join public.cards c on c.set_id = v_set_id and c.card_number = expected.card_number
    where c.image_url is distinct from expected.url or c.image_source_note is distinct from expected.source
  ) then
    raise exception 'A CDN image was not filled or replaced correctly, or another image was overwritten';
  end if;
  v_result := api.sync_card_catalog('pg-catalog-image-test', v_payload);
  if (v_result ->> 'cards_updated')::integer <> 0 then
    raise exception 'Repeating a CDN image update should be a no-op: %', v_result;
  end if;
end;
$test$;

set local role service_role;
do $test$
begin
  if (api.sync_card_catalog('pg-catalog-test', '[]'::jsonb) ->> 'sets_seen')::integer <> 0 then
    raise exception 'The service role could not invoke the catalog updater';
  end if;
end;
$test$;
reset role;

do $test$
declare
  v_card_id uuid;
  v_result jsonb;
begin
  v_result := api.sync_card_catalog('pg-catalog-test', $json$[
    {"code":"ZSYNC-P","name":"Sync test","kind":"promo","cards":[
      {"card_number":"001/M-P","name":"Test card","hp":60,"stage":"Basic","types":["Grass"],
       "attacks":[{"nameJa":"Test attack","cost":["Grass"],"damage":"20"}],"retreat":0,
       "cardmarket":{"price":1.25,"day":"2026-12-13"}}
    ]}
  ]$json$);
  if (v_result->>'cards_added')::integer <> 1 then
    raise exception 'Initial metadata insert failed: %', v_result;
  end if;

  select c.id into strict v_card_id from public.cards c
  join public.card_sets s on s.id = c.set_id where s.code = 'ZSYNC-P' and c.card_number = '001';

  if not exists (select 1 from public.cards where id = v_card_id
                 and hp = 60 and retreat = 0 and attacks->0->>'damage' = '20')
     or not exists (select 1 from api.get_card_catalog_market_price(v_card_id)
                    where observed_date = '2026-12-13' and price_eur = 1.25) then
    raise exception 'Mapped gameplay facts or public quote are missing';
  end if;

  v_result := api.sync_card_catalog('pg-catalog-test', $json$[
    {"code":"ZSYNC-P","name":"Sync test","kind":"promo","cards":[
      {"card_number":"1","name":"Test card","hp":70,"cardmarket":{"price":5,"day":"2026-12-12"}}
    ]}
  ]$json$);
  if (v_result->>'cards_added')::integer <> 0 or (v_result->>'cards_updated')::integer <> 0 then
    raise exception 'Existing facts or newer quote would have changed: %', v_result;
  end if;
end;
$test$;

rollback;
