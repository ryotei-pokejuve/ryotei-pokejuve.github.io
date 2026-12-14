# ポケモンカード図鑑の更新

カードの検索・詳細ページは、これまでと同じ Supabase のカードデータを表示します。同期は収録パックとカードのカタログ情報を既存のデータベースへ書き込みます。参考価格と価格履歴の登録は、従来どおり管理画面から行います。

## 取得元と更新範囲

- CardCorpus の日本版拡張パックカタログを、API キー不要の公開 JSON から取得します。アクセスにはサイト名と連絡先がわかる User-Agent を付けます。通常の同期では 2026 年 11 月 27 日を起点に、過去 365 日以内に発売したパックと発売予定日が判明しているパックを確認します。発売前でも取得元に登録された番号付きカードは順次取り込みます。発売日がまだ不明のパックは、コードを指定すると取り込めます。公開時期は取得元への掲載に依存します。[CardCorpus API](https://www.cardcorpus.com/docs)
- CardCorpus が整理したデータは出典表示を条件に CC BY 4.0 で利用できます。カード画像はこのライセンスの対象外です。取得元に画像がある場合でも、画像の表示許可を別に確認できた URL を使います。画像が未登録のカードには既存の代替表示が使われます。[データのライセンス](https://www.cardcorpus.com/docs/download)
- 確認済みの初回データは [data/card_catalog_seed.json](../data/card_catalog_seed.json) にあります。ハドウシーカー（M7、2026 年 11 月 27 日発売）の収録カード 114 件を確認できます。[公式の商品情報](https://www.pokemon-card.com/ex/m7/) · [CardCorpus の M7 データ](https://pokemon.cardcorpus.com/v1/sets/japanese/aura-seeker.json)

同期は取得・検証を終えたデータをまとめて反映します。取得や検証に失敗した回はデータベースへ送らず、データベース側で失敗した回はトランザクションが取り消されます。同じカードを再取得しても重複登録を防ぎ、取得元から消えたカードを削除せず保持します。

## 本番で有効にする

1. 本番 Supabase の SQL Editor で [supabase/card_catalog_sync.sql](../supabase/card_catalog_sync.sql) を実行します。
2. GitHub のリポジトリで **Settings → Secrets and variables → Actions** を開きます。**Variables** にプロジェクト URL を `SUPABASE_URL` として登録し、**Secrets** に同期専用として発行した Supabase Secret key を `SUPABASE_CARD_SYNC_SECRET` として登録します。プロジェクト URL の例は `https://<project-ref>.supabase.co` です。Secret key は Supabase Dashboard の **Project Settings → API Keys** で発行します。[Supabase API キー](https://supabase.com/docs/guides/getting-started/api-keys)
3. ワークフローが既定ブランチに入ったら、**Actions → ポケモンカード図鑑の更新 → Run workflow** を開きます。初回は `set_code` に `M7` を指定して `dry_run` で取得・検証結果を確認できます。本番に反映する実行では `dry_run` を解除します。
4. 反映後は [カード図鑑](https://ryotei.blog/search.html) の「パックから検索」で「ハドウシーカー」を選びます。「メガルカリオZex」の `057`（RR）と `114`（MUR）が別々に検索できることと、カード詳細が開くことを確認します。

定期実行は毎日 05:17（日本時間）です。公開リポジトリでの標準 GitHub ホストランナーと、既存の Supabase プロジェクトを使います。GitHub は公開リポジトリに 60 日間アクティビティがない場合、定期実行を停止することがあります。停止時は Actions のワークフロー画面から再有効化できます。[GitHub Actions の定期実行](https://docs.github.com/ja/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## 手動更新と履歴

同じワークフローの **Run workflow** から随時実行できます。`set_code` が空欄なら対象パックを自動検出します。取得元が停止しているときなど、リポジトリ内の確認済みデータだけで同期するには `seed_only` を選びます。試行結果は Actions の **Summary** とログで確認できます。

データベースへの反映履歴は Supabase の SQL Editor で確認できます。取得・検証で止まった回は Actions のログに残ります。

```sql
select *
from public.card_catalog_sync_runs
order by started_at desc, id desc
limit 30;
```

## ローカル確認

リポジトリのルートで Python 3.12 から実行します。

```powershell
python -m unittest discover -s tests -p test_card_catalog_sync.py
python tools/card_catalog_sync.py --dry-run --set M7
python tools/card_catalog_sync.py --dry-run --seed-only --set M7
```

既存スキーマと今回のマイグレーションを適用した検証用データベースで、SQL の統合テストも実行できます。

```powershell
psql -v ON_ERROR_STOP=1 -f supabase/test_card_catalog_sync.sql
```
