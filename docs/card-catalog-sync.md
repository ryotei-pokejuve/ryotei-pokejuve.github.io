# ポケモンカード図鑑の更新

カードの検索・詳細ページは、これまでと同じ Supabase のカードデータを表示します。同期は収録パックとカードのカタログ情報を既存のデータベースへ書き込みます。国内の参考価格と価格履歴の登録には従来の管理画面を使います。欧州の参考相場はカード詳細の別枠に表示します。

## 取得元と更新範囲

- CardCorpus の日本版拡張パックカタログを、API キー不要の公開 JSON から取得します。アクセスにはサイト名と連絡先がわかる User-Agent を付けます。通常の同期では 2026 年 11 月 27 日を起点に、過去 365 日以内に発売したパックと発売予定日が判明しているパックを確認します。発売前でも取得元に登録された番号付きカードは順次取り込みます。発売日がまだ不明のパックは、コードを指定すると取り込めます。公開時期は取得元への掲載に依存します。[CardCorpus API](https://www.cardcorpus.com/docs)
- 日本語の構築デッキと配布プロモも同期します。初回の対象は2026年7月31日以降のデッキ商品・配布カードです。配布プロモは既存のプロモセットにコレクション番号単位で追加します。
- HP、タイプ、進化段階、ワザ名・必要エネルギー・ダメージ、特性名などは CardCorpus の日本語詳細ファイルから取り込みます。印刷された効果文は複製せず、詳細ファイル未公開のセットは掲載後の同期で補完します。[詳細データの仕様](https://www.cardcorpus.com/docs/text)
- CardCorpus が配信する Cardmarket の価格ガイド値は、同じカード・同じ印刷版に価格がある場合に、日付とユーロを表示します。[価格データの仕様](https://www.cardcorpus.com/docs/prices) · [Cardmarketの価格ガイド](https://insight.cardmarket.com/en/Articles/the-state-of-cardmarket-2024)
- CardCorpus が整理したデータは出典表示を条件に CC BY 4.0 で利用できます。カード画像は各権利者に帰属し、このライセンスの対象外です。カード一覧・詳細では CardCorpus が開発者向けに案内する CDN の画像 URL を参照し、画像の出典を表示します。画像ファイルはブラウザーが CDN から直接読み込みます。画像が未登録または読み込めない場合は代替表示を使います。[データのライセンス](https://www.cardcorpus.com/docs/download) · [カード画像の表示例](https://www.cardcorpus.com/docs/tutorial)
- ストームエメラルダ（M6）などの既存カードで画像 URL が登録されている場合は、その URL を引き続き使います。同期が更新する既存画像 URL は、同期で登録した CardCorpus の参照先が変わった場合に限ります。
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
