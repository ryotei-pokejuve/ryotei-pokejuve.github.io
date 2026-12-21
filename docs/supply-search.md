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

楽天は3つの値が必要。Yahoo!は YAHOO_CLIENT_ID のみで商品検索が利用できる。提携承認後に YAHOO_VC_AFFILIATE_ID を追加すると成果報酬用のリンクが有効になる。楽天のAPI登録状況とYahoo!ショッピングの提携条件を事前に公式ページで確認する。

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

## サプライ図鑑

商品名・発売日の確認済みカタログは navi/pages/supply-catalog.json に保存する。各商品の出典と確認した希望小売価格を記載する。公式の写真は転載せず、商品種別を表す図形を表示する。商品を選ぶと該当商品を販売店で検索できる。

各商品への公式アフィリエイトリンクを手動で追加する場合は、RAKUTEN_PRODUCT_AFFILIATE_LINKS または YAHOO_PRODUCT_AFFILIATE_LINKS に JSON オブジェクトを設定する。キーは supply-catalog.json の id、値は公式リンク作成ツールで生成したURL。API有効化前でも商品詳細のリンクに反映される。

カード・パック詳細の総合広告リンクにもカテゴリ設定を利用できる。キーは cards（シングルカード一覧）と packs（拡張パック一覧）。商品名・型番の個別検索とは分けて表示する。

メルカリおよび駿河屋の公式リンクは MERCARI_CATEGORY_AFFILIATE_LINKS / SURUGAYA_CATEGORY_AFFILIATE_LINKS に設定します。all（サプライ）、cards、packs、および駿河屋の buyback（宅配買取）のキーを利用できます。未設定のリンクは通常検索に遷移します。

Yahoo!のサイト審査中は発行済みIDを YAHOO_VC_AFFILIATE_ID_PENDING に保存する。承認後に YAHOO_VC_AFFILIATE_ID に設定することで商品一覧のアフィリエイトURLとカード・パック詳細の商品候補を有効にする。承認前は通常検索リンクのみを利用する。

メルカリのカード個別広告を登録するには、公式アンバサダーツールで発行したカードの検索結果URLを MERCARI_CARD_AFFILIATE_LINKS の JSON マップに追加する。キーはカードID、値は afid と keyword を含む公式生成URL。該当するカード詳細のメルカリ検索ボタンが広告リンクに変わる。未登録カードの検索条件は維持される。公式発行URLの編集や自動改変は行わない。

Amazonアソシエイトの公式生成リンクは AMAZON_CATEGORY_AFFILIATE_LINKS に設定する。キーは all（サプライ）、cards、packs。広告リンクが設定された場合はAmazonアソシエイトである旨を表示する。商品APIはアカウントの利用条件を満たしてから接続する。
