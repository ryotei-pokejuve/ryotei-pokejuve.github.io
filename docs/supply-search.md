# サプライ検索の運用

楽天市場とYahoo!ショッピングの商品検索を提供する。認証情報がない場合は検索語付きで各販売店を開く。商品データは現在販売されている商品の検索結果であり、歴代のサプライ図鑑とは異なる。

## APIとアフィリエイトを有効にする

Supabaseプロジェクトの Edge Functions → Secrets で登録する。キーをGitに保存しない。

| Secret | 内容 |
| --- | --- |
| RAKUTEN_APP_ID | 楽天のアプリID |
| RAKUTEN_ACCESS_KEY | 楽天のアクセスキー |
| RAKUTEN_AFFILIATE_ID | 楽天のアフィリエイトID |
| YAHOO_CLIENT_ID | Yahoo! JAPANのClient ID |
| YAHOO_VC_AFFILIATE_ID | バリューコマースで生成したYahoo!ショッピング用のアフィリエイトID |

各販売店に必要な値がすべて設定されると、その販売店のAPI検索が利用可能になる。楽天のAPI登録状況とYahoo!ショッピングの提携条件を事前に公式ページで確認する。

APIが使えない期間も公式のアフィリエイトリンクを作成できる場合は、任意で RAKUTEN_CATEGORY_AFFILIATE_LINKS または YAHOO_CATEGORY_AFFILIATE_LINKS に JSON オブジェクトとして登録する。キーは sleeves, cases, mats, binders, storage, counters, other。値は公式のリンク作成ツールが出力した各カテゴリへのアフィリエイトURL。キーワード未入力時のみ適用される。

- [楽天市場商品検索API](https://webservice.rakuten.co.jp/documentation/ichiba-item-search)
- [楽天アフィリエイト リンク作成](https://affiliate.rakuten.co.jp/guides/link/)
- [Yahoo!ショッピング 商品検索API](https://developer.yahoo.co.jp/webapi/shopping/v3/itemsearch.html)
- [Yahoo!ショッピング アフィリエイト利用方法](https://developer.yahoo.co.jp/webapi/shopping/affiliate.html)

## 更新・テスト

商品検索は読み取り専用の Supabase Edge Function supply-search が処理する。商品は永続保存せず、ワーカー内に5分間のキャッシュを保持する。検索元のクレジットを商品画面に表示する。

    deno test supabase/functions/supply-search/service_test.ts
    supabase functions deploy supply-search --project-ref idnhamxtwxfcxflenxko --no-verify-jwt --use-api

本番確認は https://ryotei.blog/navi/pages/supplies.html で実施する。
