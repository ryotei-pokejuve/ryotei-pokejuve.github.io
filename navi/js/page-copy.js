(function(){
  "use strict";
  const language=window.RN_LANG;
  const stylesheet=new URL("../css/page-language.css?v=1",document.currentScript.src);
  const copy=new Map(`
← トップへもどる|← Back to home
← トップへ|← Home
◀ りょていナビ|◀ Ryotei NAVI
トップ|Home
戻る|Back
カード図鑑|Card catalog
日本語版カード図鑑|Japanese Card Catalog
海外版カード一覧|International Cards
カード検索|Search cards
デッキ作成|Deck Builder
デッキのツール|Deck tools
採用率・費用見積もり|Card usage and deck cost
デッキを選ぶ|Select a deck
カード採用率ランキング|Card usage rankings
ランキングをカード名で検索|Search the rankings by card name
デッキ費用見積もり|Deck cost estimate
ポケカの採用率・デッキ費用見積もり｜りょていナビ|Pokémon TCG Card Usage and Deck Cost | Ryotei NAVI
ポケカ 一人回し｜りょていナビ|Pokémon TCG Solo Practice | Ryotei NAVI
集計元の大会一覧（Limitless）|Tournament results (Limitless)
見積もりへ|Go to estimate
ランキングへ|Go to rankings
買取メモ|Sell List
パック図鑑|Set Catalog
パック|Set
パック名|Set name
カード名|Card name
シリーズ|Series
レアリティ|Rarity
イラストレーター|Illustrator
型番|Card number
収録パック|Set
検索|Search
読み込み中…|Loading…
準備中…|Getting ready…
もう一度試す|Try again
すべて|All
選択してください|Select an option
キャンセル|Cancel
クリア|Clear
完了|Done
前へ|Previous
次へ|Next
◀ まえ|◀ Previous
つぎ ▶|Next ▶
◀ 前へ|◀ Previous
次へ ▶|Next ▶
絞り込む|Filter
絞り込み ▾|Filters ▾
未設定|Unknown
このサイトについて|About this site
運営者情報|About the operator
プライバシー|Privacy
プライバシーポリシー|Privacy Policy
免責事項|Disclaimer
お問い合わせ|Contact
カード相場検索|Card Price Search
買取メモ ↗|Sell List ↗
Shorts価格一覧 ↗|Shorts Prices ↗
検索を開く ▼|Show search ▼
検索を閉じる ▲|Hide search ▲
検索方法|Search by
カード名で検索|Card name
シリーズから検索|Series
パックから検索|Set
イラストレーターから検索|Illustrator
タグから検索|Tags
カード名・カード番号|Card name or number
例: ピカチュウ、173/165|e.g. ピカチュウ, 173/165
例：ピカチュウ|e.g. ピカチュウ
頭文字 A-Z|Initial A–Z
イラストレーター頭文字|Illustrator initial
イラストレーター名を絞り込み|Filter by illustrator name
例: Komiya|e.g. Komiya
カードタグ（複数選択可）|Card tags (select multiple)
複数選択：|Match tags:
選んだタグをすべて含む|Match all selected tags
選んだタグのどれかを含む|Match any selected tag
全シリーズ|All series
パックを選択|Select a set
表示件数|Results per page
20件|20 results
50件|50 results
100件|100 results
並び順|Sort by
標準|Default
五十音順 あ→ん|Name (Japanese order)
五十音順 ん→あ|Name (reverse Japanese order)
カード番号 小→大|Card number (low to high)
カード番号 大→小|Card number (high to low)
古い順|Oldest first
新しい順|Newest first
パック（すべて）|All sets
レアリティ（すべて）|All rarities
旧裏R|Vintage holo rare
該当するカードが見つかりませんでした。検索語を変えてお試しください。|No matching cards. Try different search terms.
通信エラーが発生しました。時間をおいてもう一度お試しください。|Could not connect. Try again in a moment.
カード図鑑について|About the card catalog
当サイトで整理・確認したポケモンカードのデータを、カード名・シリーズ・収録パック・レアリティから探せるカード図鑑です。ページを開いた時点ではカード一覧を表示し、条件を指定すると該当カードへ絞り込めます。|Browse our Pokémon TCG catalog and narrow the list by card name, series, set or rarity.
同じカード名でも、収録パックやカード番号が異なる再録カードは別カードとして掲載しています。画像・カード番号・レアリティ・収録情報は、確認しながらデータベースを更新しています。|Reprints with different sets or card numbers have separate entries. We review images, card numbers, rarities and set information as we update the catalog.
一部のカードデータ・画像配信|Some card data and images from
カードデータ・画像配信|Card data and images from
（データは|(data licensed under
、項目・表記を調整）|; fields and labels adapted)
、表示用に項目を調整）|; fields adapted for display)
、表示用に項目を加工）|; fields adapted for display)
サイト内の案内|Site navigation
図鑑ナビゲーション|Catalog navigation
一人回しへ|Go to solo practice
デッキ作成と一人回し|Deck Builder and Solo Practice
マイデッキ|My decks
編集中のデッキ|Current deck
新規デッキ|New deck
複製|Duplicate
削除|Delete
デッキはこのブラウザに保存されます。|Your decks are saved in this browser.
このデッキを削除|Delete this deck
カードを探す|Find cards
デッキ作成と一人回しにはJavaScriptが必要です。|Deck building and solo practice require JavaScript.
デッキ|Deck
デッキ名|Deck name
カードを探して「追加」を押してください。|Find a card and select Add.
CSVで保存|Export CSV
テキストで保存|Export text
CSV・テキストを読み込む|Import CSV or text
このサイトで書き出したファイルを別のデッキとして追加します。|Import a file exported from this site as a separate deck.
デッキ一覧に追加|Add to my decks
一人回し|Solo practice
7枚以上のデッキで試せます。カードの効果は自動で発動しません。カードの移動や山札の操作で手動で再現できます。|Practice with a deck of at least seven cards. Move cards and manage your deck manually to play out card effects.
シャッフルして初手を引く|Shuffle and draw opening hand
盤面の操作|Board controls
1枚引く|Draw one card
山札をシャッフル|Shuffle deck
1手戻す|Undo last move
選んだカードの移動先|Move selected card to
場へ|To play area
手札へ|To hand
トラッシュへ|To discard pile
サイド・取り置きへ|To prizes or set-aside
山札の上へ|To top of deck
山札の下へ|To bottom of deck
選択を解除|Clear selection
場|Play area
手札のカードを選んで「場へ」を押す|Select a card in your hand, then select To play area.
山札を見る|View deck
山札は空です|The deck is empty.
サイド・取り置きを見る|View prizes and set-aside cards
サイドに6枚置く|Set six Prize cards
サイドを1枚取る|Take one Prize card
トラッシュ|Discard pile
手札|Hand
山札からカードを引けます|Draw a card from the deck.
保存ファイルで復元できるのはデッキの内容です。|Exported files store the deck list.
カード情報は日本語版図鑑のデータを使用しています。|Card information comes from the Japanese card catalog.
ポケモンカードゲーム公式のルール|Official Pokémon TCG rules
ポケカの買取価格を店舗ごとに比較|Compare Pokémon card buylist prices across stores.
CSV保存|Export CSV
買取見積もり|Estimated payout
カードごとの最高額の合計|Total of the best price for each card
入力済みの金額のみ集計。未確認の価格は空欄のままにできます。|Totals use entered prices only. Leave unchecked prices blank.
＋ 店舗を追加・管理|＋ Add or manage stores
お好きな買取店を追加できます。登録後は全カードの価格欄と合計に反映されます。|Add any buylist store. It will appear in price fields and totals for every card.
店舗名|Store name
近所のカードショップ|Local card shop
買取ページURL（任意）|Buylist URL (optional)
店舗を追加|Add store
買取に出すカード一覧|Cards to sell
＋ カードを追加|＋ Add cards
メモはこのブラウザに自動保存されます。|Your sell list is saved automatically in this browser.
カードを追加すると画像と買取価格がここに表示されます。|Add cards to see their images and buylist prices here.
登録済みの参考買取価格は確認日を表示します。各店舗の最新価格を確認して入力・修正できます。写真の読み取りには|Recorded buylist prices show the date they were checked. Enter or update prices after checking each store. Photo recognition uses
を使用しています。|.
カードを追加|Add cards
0枚追加|0 cards added
カード名・型番・パックで検索|Search by card name, number or set
ピカチュウ|Pikachu
型番・セット記号|Card number or set code
パック名・セット記号|Set name or code
例：ポケモンカード151|e.g. Pokémon Card 151
収録パックを選択|Select a set
すべてのパック|All sets
カメラ・写真から探す|Find cards with a camera or photo
カメラで撮影|Take a photo
写真から探す|Choose a photo
写真の並び|Card layout in photo
自動|Automatic
1枚|One card
横2枚|Two across
横3枚|Three across
2×2枚|2 × 2 cards
3×3枚|3 × 3 cards
写真から候補を探す試験機能です。カード名と型番が鮮明に写るように撮影してください。画像は端末内で読み取ります。|Photo recognition is experimental. Make sure names and card numbers are clear. The image is processed on your device.
撮影した写真を確認|Review photo
カード検索結果|Card search results
候補をもっと見る|More matches
カード検索へもどる →|Back to card search →
Shorts 紹介カードの相場|Card Prices from Shorts
ショート動画で紹介したカードを中心に、管理者が確認して登録した参考価格をまとめています。|Browse manually checked reference prices, mainly for cards featured in our Shorts.
検索と絞り込み|Search and filters
カード名・番号・パック名|Card name, number or set
シリーズ：すべて|All series
パック：すべて|All sets
レアリティ：すべて|All rarities
レアリティ不明|Unknown rarity
Shorts新着順|Newest Shorts first
メルカリ相場 高い順|Mercari price (high to low)
メルカリ相場 安い順|Mercari price (low to high)
パック発売日 新しい順|Newest sets first
パック発売日 古い順|Oldest sets first
条件クリア|Clear filters
もっと見る|Load more
価格情報について|About these prices
カードラッシュ・晴れる屋2・メルカリなどで確認した情報を参考に、カードごとの価格を手動で登録しています。リアルタイム価格ではなく、カードの状態・店舗・時期によって実際の販売価格や買取価格は変わります。|Reference prices are entered manually using sources such as Card Rush, Hareruya 2 and Mercari. Actual sale and buylist prices vary by condition, store and date.
シリーズ・収録パック・レアリティから絞り込めます。同名カードでも収録先やカード番号が異なる場合は、それぞれ別カードとして扱っています。|Filter by series, set or rarity. Cards with the same name have separate entries when the set or card number differs.
海外版カード図鑑（英語）|International Card Catalog (English Prints)
カード名（日本語・英語）|Card name (Japanese or English)
パック名（日本語・英語）|Set name (Japanese or English)
英語版の収録セット|English set
パック名は、関連する日本語版の商品名でも検索できます。|You can also search by the related Japanese set name.
対応する日本語版|Matching Japanese print
ポケモンカード|Pokémon TCG
日本語版のパック名やセット記号から、収録カードを探せます。|Find cards by Japanese set name or set code.
歴代パックの収録カード一覧|Historical set checklists
ハドウシーカー（M7）の収録カード|Aura Seeker (M7) card list
公式のパッケージ画像一覧|Official packaging images
収録パック・商品|Sets and products
収録データの一覧表示にはJavaScriptを使用しています。|JavaScript is required to display the card list.
ハドウシーカーの案内を読む|Read the Aura Seeker guide
拡張パック · M7|Expansion · M7
発売日|Release date
2026年11月27日|November 27, 2026
メガルカリオZexやメガガブリアスZexを収録。左下の「M7」と型番を見比べながら、手元のカードを探せます。|Includes Mega Lucario Z ex and Mega Garchomp Z ex. Match the M7 set code and number at the bottom left of your card.
メガルカリオZex 4種の違い|Four Mega Lucario Z ex prints compared
公式のパッケージ画像|Official packaging image
収録カード|Set checklist
カード名・型番|Card name or number
公式のカード情報を見る|View official card information
ポケモンカード検索・型番・レアリティ・相場｜りょていナビ|Pokémon Card Search & Prices | Ryotei NAVI
ポケカ デッキ作成・一人回しツール 無料｜りょていナビ|Pokémon TCG Deck Builder & Solo Practice | Ryotei NAVI
ポケカ買取価格比較・買取メモ 無料｜りょていナビ|Pokémon Card Sell List & Buylist Comparison | Ryotei NAVI
ポケカ Shorts紹介カードの参考相場・買取価格｜りょていナビ|Pokémon Card Prices from Shorts | Ryotei NAVI
海外版ポケモンカード図鑑・英語版検索｜りょていナビ|International Pokémon Card Catalog | Ryotei NAVI
ポケモンカード パック図鑑・収録カード一覧｜りょていナビ|Pokémon TCG Set Catalog | Ryotei NAVI
このサイトについて・運営者情報｜りょていのサイト|About | Ryotei NAVI
お問い合わせ｜りょていのサイト|Contact | Ryotei NAVI
免責事項・利用規約｜りょていのサイト|Disclaimer & Terms | Ryotei NAVI
プライバシーポリシー｜りょていのサイト|Privacy Policy | Ryotei NAVI
ポケカの調べ方・デッキ・買取ガイド｜りょていナビ|Pokémon TCG Guides | Ryotei NAVI
ポケモンカード 収録パック一覧|Pokémon TCG Set List
歴代パックや構築デッキ・プロモから収録カードを探せます。セット記号はカード下部にある識別情報です。|Browse historical sets, prebuilt decks and promos. The set code is printed near the bottom of the card.
パック名・セット記号・シリーズから探す|Filter by set name, code or series
登録商品・パック|Registered sets and products
登録カード|Cards in the catalog
パック一覧|Set list
ガイド一覧|Guides
カードガイド一覧|Card guides
日本語版図鑑|Japanese catalog
海外版図鑑|International catalog
2026年12月14日|December 14, 2026
参照したカード情報|Card references
カード画像配信・他言語版の対応データ|Card images and linked language editions
ポケモンカードを調べたり集めたりするための個人運営サイトです。りょていが運営しています。|Ryotei runs this independent site for Pokémon card research and collecting.
掲載している内容|What you can do here
国内外のカード図鑑やパック別の収録カード一覧を提供しています。所持カードの管理、デッキ作成、一人回し、買取価格の比較にも利用できます。動画一覧やポケカの調べ方ガイドも掲載しています。|Browse Japanese and international cards, track your collection, build decks, practice solo and compare buylist prices. The site also includes videos and card guides.
カード価格について|About card prices
表示価格は、管理者が確認して登録した時点の参考値です。リアルタイム価格や売買成立価格を保証するものではなく、カードの状態、店舗、時期によって実際の価格は変わります。|Prices are reference figures recorded when checked. Actual prices vary by condition, store and date.
運営者|Site operator
運営者名|Name
りょてい|Ryotei
主な発信|Content
ポケカ開封、引退品、Shorts、ライブ配信|Pokémon TCG openings, collection purchases, Shorts and livestreams
りょていのチャンネル|Ryotei’s YouTube channel
権利について|Rights
ポケットモンスター・ポケモン・Pokémonは任天堂・クリーチャーズ・ゲームフリークの登録商標です。当サイトは各権利者とは関係のない非公式サイトです。|Pocket Monsters, Pokémon and their Japanese names are registered trademarks of Nintendo, Creatures and Game Freak. This is an independent fan site.
旧デザイン|Classic layout
旧2D版を開く|Open the classic 2D site
動画や掲載情報、サイトの不具合については、運営者のXからご連絡ください。|Contact Ryotei on X about videos, site content or a site issue.
X（@ryotei123456）を開く|Open X (@ryotei123456)
カード情報の訂正|Card data corrections
カード名、型番、誤っている箇所、確認できる情報源を添えていただけると確認しやすくなります。|Please include the card name, number, the item to correct and a source we can check.
ご注意|Before you contact us
公開投稿に個人情報を書かないようご注意ください。カードの個別査定、将来価格の予想、売買先の指定には回答できません。権利に関するご連絡は、対象ページと該当箇所をお知らせください。|Keep personal information out of public posts. We cannot provide individual appraisals, price forecasts or recommendations on where to trade. For rights-related inquiries, include the page and the relevant material.
免責事項・利用規約|Disclaimer & Terms
最終更新日：2026年8月18日|Last updated: August 18, 2026
最終更新日：2026年12月23日|Last updated: December 23, 2026
掲載情報|Published information
正確な情報の掲載に努めますが、完全性、正確性、最新性を保証しません。動画一覧は外部APIの状態により取得できない場合があります。|We aim for accurate information and make no guarantee of completeness, accuracy or timeliness. The video list depends on external API availability.
カード価格|Card prices
カード価格は登録時点の参考情報です。リアルタイムの販売価格、買取価格、取引成立価格ではありません。売買の判断は複数の情報を確認したうえで、ご自身の責任で行ってください。|Card prices are reference figures at the time of entry. Check multiple sources and make your own decisions when buying or selling.
カードの状態、版、鑑定の有無、店舗、時期により実際の価格は大きく変わる場合があります。|Actual prices may vary substantially by condition, edition, grade, store and date.
損害に関する免責|Limitation of liability
当サイトの利用または利用不能によって生じた損害について、運営者は故意または重大な過失がある場合を除き責任を負いません。|The operator assumes no liability for damages arising from use of or inability to use the site, except in cases of intent or gross negligence.
禁止事項|Prohibited use
サイトやデータベースへ過度な負荷を与えるアクセス|Putting excessive load on the site or database
不正アクセスや機能を妨害する行為|Unauthorized access or interference with site functions
法令または公序良俗に反する利用|Use that violates laws or public order and morals
文章やデータの無断での大量複製・再配布|Unauthorized mass copying or redistribution of content or data
著作権・商標|Copyright and trademarks
動画、画像、商品名、商標等の権利は各権利者に帰属します。当サイトは各権利者が運営・公認するものではありません。|Videos, images, product names and trademarks belong to their respective rights holders. They do not operate or endorse this site.
個人情報|Personal information
お問い合わせ時に利用者が任意で提供した情報は、回答と必要な連絡のためにのみ利用します。法令に基づく場合を除き、本人の同意なく第三者へ提供しません。|We use information you voluntarily provide in an inquiry to respond and follow up as needed. We do not share it with third parties without consent unless required by law.
Cookieとアクセス情報|Cookies and usage data
利用状況の把握、機能提供、広告配信のためにCookie等を使用する場合があります。Cookieには、それ単独で氏名や住所を特定する情報は含まれません。ブラウザの設定で無効にできます。|We may use cookies and similar technologies for analytics, site features and advertising. Cookies do not identify your name or address on their own. You can disable them in your browser settings.
アクセス解析|Analytics
サイト改善のためGoogle Analyticsを利用しています。ページの閲覧状況や機能の利用状況を集計します。|We use Google Analytics to measure page views and feature usage and to improve the site.
Googleによるデータの取り扱い|How Google uses data
もご確認ください。|provides more details.
広告配信|Advertising
当サイトはGoogle AdSenseを利用する場合があります。Googleなどの第三者配信事業者は、利用者の興味に応じた広告を表示するためCookieを使用することがあります。パーソナライズ広告は|This site may use Google AdSense. Third-party providers such as Google may use cookies to personalize ads. Manage personalized ads in
Googleの広告設定|Google Ads Settings
から管理できます。|.
外部サービス|External services
YouTube、X、Supabaseなどの外部サービスを利用しています。外部サイトでの情報の取り扱いは各サービスのプライバシーポリシーをご確認ください。|We use external services including YouTube, X and Supabase. See each provider’s privacy policy for how it handles information.
サプライ検索で入力された検索語は商品検索先のサービスに送信されます。商品画像を販売元から取得する場合があります。購入リンクにはアフィリエイト広告を含む場合があります。Yahoo!ショッピングの購入先リンクの変換にはNAINS AFFILIATEのLinkSwitchを利用しています。リンク先URLや閲覧ページなどの情報が同サービスへ送信される場合があります。|Accessory search terms are sent to the relevant product search provider. Product images may come from stores. Purchase links may include affiliate links. We use NAINS AFFILIATE LinkSwitch to convert Yahoo! Shopping links. LinkSwitch may receive the destination URL and the page you are viewing.
変更|Updates
法令やサイト内容の変更に応じて本ポリシーを改定する場合があります。変更後の内容はこのページに掲載します。|We may revise this policy when laws or the site change. Updates will appear on this page.
ポケカの調べ方ガイド|Pokémon TCG Guides
一人回しでデッキの初手をチェックする方法|How to test opening hands in solo practice
メガルカリオZexのお試しデッキで初手7枚を確認。1万回引いた割合と、枚数を変える前後の比べ方を紹介します。|Test seven-card opening hands with a sample Mega Lucario Z ex deck. See results from 10,000 draws and learn how to compare deck changes.
日本語版と海外版の違い|Comparing Japanese and international prints
同じイラストのピカチュウを並べてレアリティ表記や収録先を比べます。|Compare how Pikachu prints with the same artwork display rarity and set information.
ポケカの買取表で同じカードを探す方法|How to find an exact card on a buylist
カードラッシュの買取表でカード名と型番を使って絞り込み、ピカチュウ025/165の通常版・ミラー版を見分ける手順です。|Search the Card Rush buylist by name and number, then identify the regular or reverse holo Pikachu 025/165.
英語版ロケット団のミュウツーexを日本語から探す|Find English Team Rocket’s Mewtwo ex using Japanese names
ロケット団のミュウツーexの日本語版と英語版の番号を比較。Destined Rivalsを日本語のパック名とレアリティから探せます。|Compare card numbers across Japanese and English prints, and find Destined Rivals by Japanese set name and rarity.
ハドウシーカーのメガルカリオZex 4種の違い|Four Mega Lucario Z ex prints in Aura Seeker
メガルカリオZexの057/078、096/078、110/078、114/078を比較。|Compare Mega Lucario Z ex 057/078, 096/078, 110/078 and 114/078.
ハドウシーカーの収録一覧|Aura Seeker checklist
も見られます。|is also available.
BLOGを読み込んでいます……|Loading the blog…
ハドウシーカーのメガルカリオZex 4種の違い｜りょていのサイト|Four Mega Lucario Z ex Prints | Ryotei NAVI
拡張パック「ハドウシーカー」のメガルカリオZexには、|Mega Lucario Z ex has four prints in Aura Seeker:
の4種類があります。開封したカードは図鑑で名前を検索できます。候補が複数出たらカード左下のセット記号|. Search the catalog by card name. If several prints match, use the set code at the bottom left,
と型番を見比べてください。|, and the card number.
ハドウシーカーの収録カード一覧を開く|Open the Aura Seeker checklist
4種類はカードの左下で見分ける|Identify the four prints by the bottom-left number
ハドウシーカー収録のメガルカリオZex|Mega Lucario Z ex in Aura Seeker
確認できる詳細|Catalog entry
057/078の詳細|Details for 057/078
096/078の詳細|Details for 096/078
110/078の詳細|Details for 110/078
114/078の詳細|Details for 114/078
カード左下の|The bottom-left number
はカード番号が114で分母が078という表記です。前の数字が分母を超えるカードも収録されています。お店や図鑑によっては「114」だけを表示するので、セット記号のM7も確認してください。|has card number 114 and printed set size 078. Some cards are numbered above that size. A store or catalog may show only 114, so check for the M7 set code too.
対戦で見るのは、特性を使える位置とワザの条件|In play: the Ability’s position and the attack’s condition
メガルカリオZexはリオルから進化するHP330のカードです。特性「ハドウシーカー」は、このカードが|Mega Lucario Z ex has 330 HP and evolves from Riolu. You can use its Aura Seeker Ability once during your turn while it is in the
バトル場|Active Spot
にいるときに自分の番に1回使えます。山札のサポートを手札に加えられるので、使いたいサポートが手札に見えていないターンの選択肢になります。ベンチに置いている間はこの特性を使えません。|. It can put a Supporter from your deck into your hand when the one you need is missing. The Ability is unavailable while Mega Lucario Z ex is Benched.
ワザ「ダンシングフィスト」は通常120ダメージで、相手の|Dancing Fist does 120 damage, or 240 if the opponent’s
バトルポケモンがポケモンex|Active Pokémon is a Pokémon ex
なら240ダメージになります。相手のベンチにexがいても、そのターンの相手バトルポケモンがexでなければ120です。メガシンカexはきぜつすると相手にサイドを3枚取られるため、前に出すときは特性で得るサポートと、次の番に倒されるかを一緒に見ます。|. A Benched Pokémon ex does not increase the damage. A Knocked Out Mega Evolution Pokémon ex gives up three Prize cards, so weigh the Supporter you can find against the risk of a Knock Out next turn.
開封のメモと買取のメモを分ける|Track pulls and buylist prices separately
コレクションの記録には、たとえば「M7 110/078・SAR・1枚」と書くと絵柄まで特定できます。対戦用に手持ちを数えるときはカード名でまとめると確認しやすくなります。買取を探すときは、上の表から手元の番号の詳細を選んで店の買取表に進み、レアリティ・状態を見てから金額を比較します。|A collection entry such as “M7 110/078 · SAR · 1 copy” identifies the exact print. For play, count copies by card name. To sell one, open its entry above and compare buylist prices for the same rarity and condition.
型番が同じときの買取表の見方も確認する|How to use a buylist when prints share a number
ポケモンカードゲーム公式 ハドウシーカー|Official Pokémon TCG Aura Seeker page
ポケモンカードゲーム公式 メガルカリオZex 057/078|Official Mega Lucario Z ex 057/078 entry
CardCorpusのカード番号とレアリティ（JSON）|CardCorpus card numbers and rarities (JSON)
ポケカの買取表で同じカードを探す方法｜りょていのサイト|Find an Exact Card on a Buylist | Ryotei NAVI
買取表では、カード名・型番で候補を絞り、最後に加工と状態を照合します。ポケモンカード151のピカチュウでは、同じ|Search a buylist by card name and number, then match the finish and condition. Pikachu from Pokémon Card 151 shares
でも通常版、モンスターボール柄ミラー、マスターボール柄ミラーがあるため、型番が合ったあとにもう一度、手元のカードを見ます。|across the regular, Poké Ball reverse holo and Master Ball reverse holo prints. Check the finish after matching the number.
カードラッシュでカード名と型番を分けて検索する|Search Card Rush by name and number separately
カードの左下を見て、セット記号とカード番号を控えます。この例では|Write down the set code and card number at the bottom left. In this example they are
日本語版図鑑で「ピカチュウ」を探して、収録セットが「ポケモンカード151」、番号が「025」の詳細ページを開きます。詳細の「カードラッシュの買取表」から、カード名と型番が入った検索を開けます。|Find Pikachu in the Japanese catalog and open number 025 from Pokémon Card 151. Select Card Rush buylist to open a search with the name and number filled in.
買取表では「カード名／商品名」に|On the buylist, check that the name field contains
、「型番」に|and the number field contains
が入っていることを確認します。複数件出た場合は、商品名の括弧書きや画像を見て、手元の加工と一致する行を選びます。|. If several results appear, use the titles and photos to match your card’s finish.
日本語版図鑑でピカチュウ 025/165を開く|Open Pikachu 025/165 in the Japanese catalog
025/165の3種類を見分ける|Identify the three 025/165 finishes
ピカチュウ SV2a 025/165の加工別チェック|Pikachu SV2a 025/165 finishes
加工|Finish
カード表面で見るところ|What to check on the front
通常版|Regular
背景にボール柄がありません。手元にあるカードを斜めにして、柄の反射が出るかを見ます。|The background has no ball pattern. Tilt the card to check for a reflective pattern.
モンスターボール柄ミラー|Poké Ball reverse holo
反射する丸いボール柄の上半分に、マスターボールの「M」がありません。|The top half of the reflective ball pattern has no M.
マスターボール柄ミラー|Master Ball reverse holo
ボール柄の上半分に「M」があります。写真で判別しづらければ、光の角度を変えて確認します。|There is an M on the upper half of the ball. If a photo is unclear, tilt the card under the light.
図鑑のピカチュウ 025/165を開くと、「加工・仕様違い」で3種類の表面画像を並べて確認できます。|Open Pikachu 025/165 and use Print and finish variants to compare front images of all three versions.
カード名とセットが同じでも、左下が|Even with the same name and set, a bottom-left number of
ならイラストが異なるARです。買取表で025/165が並んだときは加工を、番号が違うときはカード自体を見比べると整理しやすくなります。|identifies the Art Rare with different artwork. Match the finish when the results share 025/165, and compare the card itself when the numbers differ.
店舗を比べる前に、条件を揃える|Compare like-for-like across stores
比較用に「ピカチュウ／SV2a／025/165／マスターボール柄ミラー」のように1行で控えておくと、他店でも同じ版を探せます。買取表の金額を見た日と、カード裏面の白欠けや表面のキズの有無も残しておくと、査定結果との差を確認しやすくなります。宅配を使う場合は店ごとの送料と返送条件も確認します。|Record the exact print, for example “Pikachu / SV2a / 025/165 / Master Ball reverse holo”. Note the date of the quote, whitening on the back and any scratches. For mail-in offers, also check shipping and return terms.
173/165の日本語版と英語版も見比べる|Compare Japanese and English Pikachu 173/165
ポケモンカードゲーム公式 ピカチュウ 025/165|Official Pikachu 025/165 card entry
ポケモンカードゲーム公式 ポケモンカード151|Official Pokémon Card 151 page
CardCorpusのカード表示 ピカチュウ 025/165の加工違い|CardCorpus: Pikachu 025/165 finishes
カードラッシュ ポケモンカード買取表|Card Rush Pokémon TCG buylist
英語版ロケット団のミュウツーexを日本語から探す｜りょていのサイト|Find English Team Rocket’s Mewtwo ex | Ryotei NAVI
日本語版で|The Japanese print numbered
のロケット団のミュウツーexは、英語版では|of Team Rocket’s Mewtwo ex corresponds to the English card numbered
です。英語版図鑑では「ロケット団の栄光」と入力すると、対応カードを含む英語版セット|. In the English catalog, enter ロケット団の栄光 to find the English set
にたどり着けます。|, which contains the matching card.
英語のセット名が分からないときの検索手順|Search when you do not know the English set name
海外版図鑑のカード名に「ロケット団のミュウツーex」、パック名に「ロケット団の栄光」を入れます。|In the international catalog, enter ロケット団のミュウツーex as the card name and ロケット団の栄光 as the set name.
日本語版のSARと同じイラストを探すときは、「スペシャルアートレア相当（SAR） /|To find the artwork of the Japanese SAR, select the corresponding rarity,
」を選びます。|.
結果に出る|Compare the artwork of result
の画像を、日本語版|with the Japanese card
と見比べます。詳細の「対応する日本語版」から日本語の番号も確認できます。|. The Matching Japanese print link in the card details also gives you the Japanese number.
海外版図鑑で231/182の検索結果を開く|Open the international catalog results for 231/182
同じイラストに対応する4組の番号|Four pairs with matching artwork
日本語版「ロケット団の栄光」と英語版|These Team Rocket’s Mewtwo ex prints come from the Japanese set Glory of Team Rocket and the English set
のうち、ロケット団のミュウツーexの対応を並べました。左と右でレアリティの呼び方が違う場合も、各詳細ページのイラストと番号を照合できます。|. Rarity labels may differ between editions. Check the artwork and number on each detail page.
ロケット団のミュウツーexの日英対応|Team Rocket’s Mewtwo ex: Japanese and English matches
日本語版（SV10）|Japanese (SV10)
英語版（DRI）|English (DRI)
日本語のパック名を入れると、別のパック由来のカードも出る理由|Why a Japanese set query can return cards from other sets
英語版の|The English set
には、日本語版「ロケット団の栄光」に加えて、「熱風のアリーナ」などに収録されたカードも含まれます。パック名で検索すると英語版のセット全体が候補になります。手元の1枚を探すなら、その結果からカード名と英語版の型番で絞ると見つけやすくなります。|includes cards from Glory of Team Rocket and other Japanese sets such as Heat Wave Arena. A set search returns the entire English set. Narrow those results by card name and English card number.
「日本語版と英語版で番号は共通」と思って探すと混乱しやすいところです。|Japanese and English card numbers may differ.
ピカチュウ151の173/165|Pikachu 173/165 from 151
のように共通のケースもあるので、交換リストや出品メモには言語とセット記号を番号と一緒に書くと区別できます。|is an example where they match. Include the language and set code alongside the card number in trade or sale lists.
ポケモンカードゲーム公式 ロケット団の栄光|Official Glory of Team Rocket page
Pokémon公式 Destined Rivalsのカードリスト（PDF）|Official Destined Rivals checklist (PDF)
CardCorpusの収録セット・対応情報（JSON）|CardCorpus set and print matches (JSON)
日本語版と海外版の違い｜ポケモンカード｜りょていのサイト|Japanese and International Prints Compared | Ryotei NAVI
街を駆けるピカチュウのイラストは日本語版も英語版も同じです。左下を見ると日本語版には「AR」があり、英語版では金色の星が付いています。簡体字中国語版では同じ絵柄が別の型番のプロモになりました。|The Japanese and English prints share the same running Pikachu illustration. The Japanese print has AR at the bottom left, while the English print has a gold star. The Simplified Chinese edition uses the artwork on a promo with a different number.
同じ173/165でもレアリティの表記が違う|Same 173/165 number, different rarity symbols
日本語のピカチュウ。左下にSV2aと173/165。|Japanese Pikachu with SV2a and 173/165 at the bottom left.
日本語版 ピカチュウ|Japanese Pikachu
日本語版の詳細|Japanese card details
英語のPikachu。左下にMEW ENと173/165。|English Pikachu with MEW EN and 173/165 at the bottom left.
英語版|English print
MEW EN · 173/165 · 金色の星1つ|MEW EN · 173/165 · One gold star
英語版の詳細|English card details
どちらもイラストはHiroyuki Yamamotoさんで型番は|Hiroyuki Yamamoto illustrated both prints. Both are numbered
です。左下の番号のそばにある日本語版の|. The Japanese print shows
AR（アートレア）|AR (Art Rare)
に対して、英語版の金色の星1つは|near the number. The single gold star on the English print means
を表します。セット記号は日本語版が|. The set code is
で英語版が|in Japanese and
発売日にも差があります。日本語版「ポケモンカード151」は2023年6月16日発売です。英語版|in English. The Japanese Pokémon Card 151 set released on June 16, 2023. The English set
は同年9月22日発売でした。|released on September 22 that year.
簡体字中国語版では同じ絵柄がプロモになった|The same artwork became a Simplified Chinese promo
日本語版と英語版では151のパックに入っている絵柄です。簡体字中国語版では|The artwork appears in 151 packs in Japanese and English. In Simplified Chinese it appears as
のプロモとして登場しています。|, a promo.
日本語版詳細の「他言語版」|In the Japanese card details, open Other languages
から各版のセットと番号を確認できます。|to check the set and number for each edition.
日英でも型番が変わるカードがある|Some Japanese and English prints use different numbers
151のピカチュウは日英で同じ番号でした。対照的にロケット団のミュウツーexは日本語版のSARが|Pikachu from 151 has the same Japanese and English number. Team Rocket’s Mewtwo ex has Japanese SAR number
で英語版の同じ絵柄は|, while the English print with the same artwork is
です。どのセットに入ったかまで見ると各版を集めるときの違いが分かります。|. Check each set as well when collecting all the editions.
ロケット団のミュウツーexの日英4種を比べる|Compare four Japanese and English Team Rocket’s Mewtwo ex prints
ポケモンカードゲーム公式 ピカチュウ 173/165|Official Pikachu 173/165 card entry
ポケモンカードゲーム公式 ポケモンカード151の商品情報|Official Pokémon Card 151 product information
Pokémon公式 英語版151のカードリスト（PDF）|Official English 151 checklist (PDF)
、記事用に項目を抜粋）|; selected fields shown)
一人回しでデッキの初手をチェックする方法｜りょていのサイト|Test Opening Hands in Solo Practice | Ryotei NAVI
このサイトの|Use our
では、デッキをシャッフルして初手7枚を引けます。カードの効果は自動で発動しません。カードは手で動かします。この記事ではメガルカリオZexのお試しデッキを使います。初手で見るカードと、最初の番に動けなかった手札を紹介します。枚数を変える前後の比べ方も説明します。|tool to shuffle a deck and draw seven cards. Move cards yourself to play out effects. This guide uses a sample Mega Lucario Z ex deck to show which cards to look for, why some opening hands stall and how to compare deck changes.
サンプルデッキを読み込む|Import the sample deck
サンプルは60枚のデッキです。まずCSVファイルを保存してください。|Start by downloading the 60-card sample deck as a CSV file.
メガルカリオZex お試しデッキ（CSV）を保存する|Download the Mega Lucario Z ex sample deck (CSV)
を開きます。|.
「CSV・テキストを読み込む」で保存したCSVを選びます。|Under Import CSV or text, select the file you downloaded.
「メガルカリオZex お試しデッキ · 60枚」と出たら「デッキ一覧に追加」を押します。|When the 60-card sample deck appears, select Add to my decks.
「一人回しへ」に進み「シャッフルして初手を引く」を押します。|Go to Solo Practice, then select Shuffle and draw opening hand.
デッキはブラウザに保存されます。次からは「編集中のデッキ」で選ぶだけで使えます。|Your deck is saved in this browser. Select it under Current deck next time.
デッキの中身|Deck list
メガルカリオZex お試しデッキ（60枚）|Mega Lucario Z ex sample deck (60 cards)
種類|Category
カードと枚数|Cards and quantities
合計|Total
ポケモン|Pokémon
リオル4、メガルカリオZex3、ダンバル4、メタング4、メタグロス1|4 Riolu, 3 Mega Lucario Z ex, 4 Beldum, 4 Metang, 1 Metagross
サポート|Supporters
グッズ・ポケモンのどうぐ|Items and Pokémon Tools
スタジアム|Stadiums
グラビティーマウンテン2|2 Gravity Mountain
エネルギー|Energy
基本鋼エネルギー15|15 Basic Metal Energy
たねポケモンはリオルとダンバルの8枚だけです。メガルカリオZexはリオルから進化します。メタングはダンバルから進化します。|Riolu and Beldum are the only eight Basic Pokémon. Mega Lucario Z ex evolves from Riolu and Metang evolves from Beldum.
初手で見る4つのポイント|Four things to check in your opening hand
たねポケモンがあるか。|Do you have a Basic Pokémon?
リオルもダンバルもなければ、バトル場に出せるポケモンがいません。ルールでは引き直しです。一人回しは自動で引き直さないので「初手からやり直す」を押します。|Without Riolu or Beldum, you have no Pokémon to put in the Active Spot. Mulligan by selecting Draw a new opening hand.
リオルがあるか。|Do you have Riolu?
メガルカリオZexに進化できるのはリオルだけです。|Only Riolu evolves into Mega Lucario Z ex.
サポートがあるか。|Do you have a Supporter?
サポートは自分の番に1枚だけ使えます。先攻の最初の番は使えません。|You can play one Supporter per turn, except on your first turn when going first.
基本鋼エネルギーの枚数。|How many Basic Metal Energy cards did you draw?
0枚だとワザの準備が進みません。多すぎると手札がエネルギーで埋まります。|Zero Energy slows your attack setup. Too many copies crowd out other cards.
1万回引いて数えた割合|Results from 10,000 opening hands
一人回しと同じシャッフル処理で、初手7枚を10,000回引きました。サイトの|We drew 10,000 seven-card hands using the same shuffle and draw implementation in
の初手作成をそのまま使っています。|as the solo practice tool.
初手7枚の状態（10,000回）|Seven-card opening hands (10,000 trials)
初手の状態|Opening hand
回数|Count
割合|Share
たねポケモンがない|No Basic Pokémon
リオルがある|At least one Riolu
サポートがある|At least one Supporter
たねポケモンはあるがサポートがない|Basic Pokémon but no Supporter
基本鋼エネルギーがない|No Basic Metal Energy
たねポケモンがない初手は約3回に1回です。8枚から計算した値も34.6%でほぼ同じです。このデッキは初手の引き直しが多いと分かります。|About one in three hands had no Basic Pokémon, close to the calculated probability of 34.6% with eight Basics. This deck mulligans fairly often.
手で20回引いた結果|Results from 20 manual draws
実際に一人回しの画面で「初手からやり直す」を20回押しました。|We selected Draw a new opening hand 20 times in Solo Practice.
一人回しで20回引いた初手|20 opening hands in solo practice
20回中|Out of 20
1万回の割合|Share in 10,000 trials
6回（30%）|6 (30%)
10回（50%）|10 (50%)
13回（65%）|13 (65%)
20回では1回の違いが5ポイントになります。サポートは1万回の割合より約19ポイント低く出ました。手で数えるときは、この程度のぶれが出ると考えてください。|One extra match out of 20 moves the percentage by five points. The Supporter result was about 19 points lower than in 10,000 trials. Expect variation in small manual samples.
最初の番に動けなかった例|Examples of stalled first turns
例1：たねポケモンがいない|Example 1: No Basic Pokémon
初手は「ジャッジマン、基本鋼エネルギー3枚、ふうせん、メタング、コルニの本気」でした。リオルもダンバルもないので、ポケモンを場に出せません。この初手は引き直しです。20回のうち6回がこの形でした。|The hand contained Judge, three Basic Metal Energy, Air Balloon, Metang and Korrina’s Determination. With no Riolu or Beldum to put into play, it was a mulligan. Six of the 20 hands had no Basic Pokémon.
例2：たねポケモンはいるが、進化先しかない|Example 2: One Basic and several Evolution cards
初手は「メタング3枚、メガルカリオZex、基本鋼エネルギー2枚、ダンバル」でした。最初の番に1枚引くと、リーリエの決心が来ました。|The hand contained three Metang, Mega Lucario Z ex, two Basic Metal Energy and Beldum. The first draw was Lillie’s Determination.
ダンバルを選んで「場へ」を押しました。|Select Beldum and send it to the play area.
基本鋼エネルギーを選んで「場へ」を押しました。|Select Basic Metal Energy and send it to the play area.
一人回しの「場」には置き方の区別がありません。つけたエネルギーはポケモンの横に並べます。|The solo play area has no attachment slots. Place attached Energy next to its Pokémon.
この番にできたのはここまでです。メタングとダンバルは最初の番に進化できません。メガルカリオZexを出すにはリオルが必要です。先攻なら、引いたリーリエの決心も使えません。手札7枚のうち4枚が、場にいないポケモンの進化先でした。山札からポケモンを用意するなかよしポフィン、ハイパーボール、ポケパッドが1枚もなかったことも原因です。|That was the extent of the turn. You cannot evolve on your first turn, and Mega Lucario Z ex needs Riolu. Going first also prevents you from playing the Supporter you drew. Four cards in the opening hand were Evolutions, and there was no Buddy-Buddy Poffin, Ultra Ball or Poké Pad to get more Pokémon from the deck.
1手戻すで別の動きを試す|Use Undo to try a different play
カードを動かした後でも「1手戻す」で直前の状態に戻せます。例2でエネルギーを場へ出した後に押すと、エネルギーだけが手札に戻りました。どのカードを使うか迷ったら、両方を試して比べられます。「初手からやり直す」も1手として記録されます。|Undo last move returns you to the previous state. In Example 2 it put the Energy back in your hand. Try both plays if you are unsure which to make. Drawing a fresh opening hand counts as one move too.
対戦に近い形で試すときは、初手の後に「サイドに6枚置く」を押します。|To simulate a match setup, select Set six Prize cards after you draw your opening hand.
枚数を変える前後を比べる|Compare two versions of your deck
マイデッキの「複製」を押します。「〜 のコピー」ができて、それが編集中になります。元のデッキはそのまま残ります。|Select Duplicate under My decks. The copy becomes your current deck and the original stays saved.
コピーの枚数を変えます。60枚のときは「＋」が押せません。先に減らすカードの「−」を押してから「＋」を押します。|Adjust counts in the copy. At 60 cards, use − to make room before using +.
「編集中のデッキ」を切り替えながら、両方で同じ回数だけ初手を引きます。|Switch between the decks under Current deck and draw the same number of hands with each.
上の4つのポイントに当てはまった回数を数えます。|Count how often each of the four opening-hand checks applies.
例として、基本鋼エネルギーを1枚減らしてリーリエの決心を1枚増やしました。それぞれ10,000回引いた結果です。|We swapped one Basic Metal Energy for one Lillie’s Determination and drew 10,000 hands with each version.
基本鋼エネルギー15→14、リーリエの決心2→3（各10,000回）|Basic Metal Energy 15 → 14, Lillie’s Determination 2 → 3 (10,000 trials each)
変更前|Before
変更後|After
サポートが入る初手は増え、エネルギーがない初手も増えました。たねポケモンの枚数は変えていないので、34.4%と34.9%の差は偶然のぶれです。変化は2ポイント前後なので、手で20回引くだけでは見分けられません。比べたい項目に関係するカードだけを変えて、回数を多めに取りましょう。|Hands with a Supporter became more common, as did hands without Energy. The Basic count stayed the same, so the difference between 34.4% and 34.9% is sampling variation. Changes of around two points are hard to see in 20 draws. Change only the relevant cards and use a larger sample.
一人回しを開いて試す|Try Solo Practice
メガルカリオZexの4種類の違いも確認する|Compare the four Mega Lucario Z ex prints
追加|Add
メモ|Notes
未確認|Not checked
状態や傷など（任意）|Condition or damage (optional)
このブラウザに保存済み|Saved in this browser
保存できませんでした。CSVで保存してください。|Could not save locally. Export a CSV to keep your list.
パック一覧を読み込めませんでした|Could not load sets
カード名・型番・パックのいずれかを指定してください。|Enter a card name, card number or set.
カード図鑑を検索中…|Searching the card catalog…
検索条件を変更|Change search filters
カード図鑑を読み込めませんでした。もう一度お試しください。|Could not load the card catalog. Try again.
文字読み取りの準備中…（初回は時間がかかります）|Getting text recognition ready. The first run may take a moment.
候補を特定できませんでした。カード名や型番で検索してください。|No matches identified. Try a name or number search.
写真を読み取れませんでした。カード名・型番で検索できます。|Could not read the photo. Try a name or number search.
カードを見つけられませんでした。検索から追加してください。|Could not find that card. Search to add it.
カード図鑑を読み込めませんでした。|Could not load the card catalog.
このブラウザに保存できませんでした。必要なデッキをファイルに保存してください。|Could not save in this browser. Export any decks you want to keep.
カード名を入れてください。|Enter a card name.
検索中…|Searching…
一致するカードがありません。|No matching cards.
検索できませんでした。もう一度お試しください。|Search failed. Try again.
初手からやり直す|Draw a new opening hand
デッキを読み込めませんでした。|Could not import the deck.
カードの選択を解除しました。|Card selection cleared.
1手前に戻しました。|Last move undone.
保存したデッキを開けませんでした。ブラウザの保存設定も確認してください。|Could not open saved decks. Check your browser storage settings.
別のタブで保存したデッキ一覧を開けませんでした。|Could not load the deck list saved in another tab.
カードを追加できませんでした。検索からもう一度お試しください。|Could not add that card. Search and try again.
カード名や番号|Card name or number
指定されたパックが見つかりませんでした。|Set not found.
図鑑データを取得できませんでした。|Could not load catalog data.
画像なし|No image
タグはまだ登録されていません|No tags yet
タグを1つ以上選択してください。|Select at least one tag.
イラストレーターを選択してください。|Select an illustrator.
パックを選択してください。|Select a set.
相場・詳細を見る ›|View prices and details ›
ショート動画を見る|Watch Short
条件に合うカードはありません。|No matching cards.
読み込みに失敗しました。|Could not load results.
不明|Unknown
発売日：|Release date:
販売価格|Sale price
買取価格|Buylist price
相場|Market price
プロフィール|Profile
歴史|History
実績|Milestones
YouTubeでチャンネル情報を見る ↗|View channel information on YouTube ↗
りょていのステータス|Ryotei’s profile
名前|Name
出身|From
カントー地方|Kanto region
趣味|Hobbies
スポーツ観戦・ツーリング・ポケカ開封|Watching sports, motorcycle touring and opening Pokémon TCG packs
ひとこと|A word from Ryotei
RSE良いよね|Ruby, Sapphire and Emerald are great.
つづきから|Continue
HISTORYを読み込んでいます……|Loading the site history…
「りょていのつうしんケーブル」|Ryotei’s link cable
各種SNSはこちらから。フォロー・ご連絡お待ちしています。|Follow Ryotei or get in touch through these social links.
レポート / 最新記事|Reports and recent posts
サイド・取り置き|Prizes and set-aside cards
リフィル|Binder pages
登録セット|Registered sets
未登録|Not recorded
パック名・セット記号・シリーズから探す|Filter by set name, code or series
カード名・型番・レアリティで絞り込み|Filter by card name, number or rarity
正式な価格は販売店でご確認ください。|Confirm the current price with the store.
セット記号|Set code
カード名・番号・レアリティから探せます。気になるカードを開くと詳細と参考相場を確認できます。|Find cards by name, number or rarity. Open a card to see its details and reference prices.
登録レアリティの内訳|Rarity breakdown
ナビのパック図鑑で見る|Browse this set in Ryotei NAVI
例：ピカチュウ、173、AR|e.g. ピカチュウ, 173, AR
ポケモンカード 収録パック一覧・発売日｜りょていナビ|Pokémon TCG Sets and Release Dates — Ryotei NAVI
例：SV2a、151、MEGA|e.g. SV2a, 151, MEGA
購入先を探す|Where to buy
ピカチュウの加工違いを比較|Compare Pikachu finishes
ピカチュウ 025/165の加工違い|Pikachu 025/165 card finishes
3種類とも左下の型番は|All three versions show
です。イラストの下にある文字欄のボール柄を見比べてください。画像を押すと拡大できます。|at the lower left. Look for the ball pattern in the text area below the artwork. Tap an image to enlarge it.
通常版|Standard
モンスターボール柄ミラー|Poké Ball reverse holo
マスターボール柄ミラー|Master Ball reverse holo
文字欄の背景にボール柄がありません。|No ball pattern behind the text.
ボール柄があり、上半分に「M」がありません。|The ball pattern has no M in its upper half.
ボール柄の上半分に「M」があります。|Look for the M in the upper half of the ball pattern.
通常版の画像を拡大|Enlarge the standard card image
モンスターボール柄ミラーの画像を拡大|Enlarge the Poké Ball reverse holo image
マスターボール柄ミラーの画像を拡大|Enlarge the Master Ball reverse holo image
店の買取表では、画像や商品名を見て、手元のカードと同じ加工の行を選んでください。柄が見えにくいときは、カードを光にかざして角度を変えると確認しやすくなります。|On each buylist, use the product name or image to find the same finish as your card. If the pattern is faint, tilt the card under a light.
図鑑でピカチュウの詳細を見る|View Pikachu in the catalog
カードラッシュの買取表|Card Rush buylist
晴れる屋2の買取表|Hareruya 2 buylist
画像出典|Image source
カードショップ・メーカーの方へ|For card shops and manufacturers
カードショップの掲載、買取サービスの紹介、ポケカ用品の協賛についてご相談いただけます。|Contact us about shop listings, buylist services and sponsorships for Pokémon TCG accessories.
店舗名または会社名、公式サイト、紹介したいサービスや商品、ご希望の掲載時期を添えて、運営者のXへご連絡ください。|Include your shop or company name, official website, product or service and preferred timing when you contact the site owner on X.
Xで掲載・協賛を相談する|Discuss listings or sponsorships on X
掲載内容や費用は個別にご相談します。協賛の掲載箇所には「PR」または「広告」を表示します。|Placement and fees are discussed individually. Sponsored placements are labeled as ads.
カードを保管する用品を探す|Find supplies to store these cards
同じ型番で買取価格がどれくらい違う？|How much do buylist prices differ for the same card number?
に、2店舗の買取表で型番と加工が一致する行を照合しました。表は確認時点の表示額です。|— we checked two stores’ buylists against the card number and finish. The table shows the amounts listed on that date.
加工|Finish
該当行なし|No matching listing found
確認時はモンスターボール柄が晴れる屋2、マスターボール柄がカードラッシュで高い表示でした。売る前に最新の買取表と、状態・送料などの条件を確認してください。|Hareruya 2 listed the higher Poké Ball price, and Card Rush listed the higher Master Ball price. Check current buylists, condition requirements and shipping costs before selling.
ポケモンカード151の未開封BOXを探す|Find a sealed Pokémon Card 151 booster box
販売店の検索結果で、単品カードやバラパックと未開封BOXを見分けてください。|Check each listing to distinguish sealed boxes from individual cards and loose packs.
初手確率|Opening Hand Odds
初手確率・サイド落ち計算|Opening Hand and Prize Odds
ポケカ初手確率・サイド落ち計算ツール｜りょていナビ|Pokémon TCG Opening Hand and Prize Odds — Ryotei NAVI
ポケカの初手確率・サイド落ち計算|Pokémon TCG Opening Hand and Prize Odds
狙ったカードが初手に来る確率を調べます。初手の7枚だけなら「引く枚数」を7にし、最初のドローまで見るなら8にします。|Find the chance of drawing a specific card. Set cards drawn to 7 for your opening hand or 8 to include your first draw.
計算条件|Calculator settings
マイデッキから選ぶ|Use a saved deck
採用枚数を読み込むカード|Import the copy count for this card
デッキ枚数|Deck size
狙ったカードの採用枚数|Copies of the target card
引く枚数|Cards drawn
計算条件のリンクをコピー|Copy settings link
計算条件のリンク|Settings link
計算結果|Results
1枚以上引く|Draw at least one
1枚も引かない|Draw none
1枚以上サイド落ち|At least one copy prized
採用したカードがすべてサイド落ち|All copies prized
カードを戻さずに引く確率です。サイド落ちはシャッフル直後のデッキから6枚を置く確率として計算します。引き直しやカードの効果は計算に含めません。|Cards are drawn without replacement. Prize odds use six cards from the shuffled deck. Mulligans and card effects are excluded.
採用枚数を比べる|Compare copy counts
採用枚数|Copies
一人回しで初手を1万回検証|10,000 opening hands tested in solo practice
無料ツール一覧|Free tools
計算にはJavaScriptが必要です。60枚に4枚採用したカードを初手7枚で1枚以上引く確率は約39.95%です。|The calculator requires JavaScript. With four copies in a 60-card deck, the chance of drawing at least one in seven cards is about 39.95%.
`.trim().split("\n").map(line=>{const boundary=line.indexOf("|");return [line.slice(0,boundary),line.slice(boundary+1)];}));
  function text(japanese){return language.text(japanese,copy.get(japanese)||japanese);}
  window.RN_PAGE_TEXT=text;
  const inlineNode=node=>node?.nodeType===Node.ELEMENT_NODE&&node.matches("a,b,code,em,i,mark,small,strong,time");
  function apply(){
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const node=walker.currentNode;
      if(node.parentElement.closest("script,style,[data-shop-en],#card-name,.catalog-card,.offer-name,.supply-pocket,.short-name,.short-meta,.card-name"))continue;
      const key=node.data.trim(), translated=text(key);
      if(key===translated)continue;
      const prefix=inlineNode(node.previousSibling)&&/^\p{L}/u.test(translated)&&!/^\s/.test(node.data)?" ":"";
      const suffix=inlineNode(node.nextSibling)&&!/[\s(]$/.test(node.data)?" ":"";
      node.data=prefix+node.data.replace(key,translated)+suffix;
    }
    for(const node of document.querySelectorAll("[aria-label],[title],[placeholder]")){
      for(const attr of ["aria-label","title","placeholder"]){
        const key=node.getAttribute(attr);
        if(key){const translated=text(key);if(key!==translated)node.setAttribute(attr,translated);}
      }
    }
    document.title=text(document.title);
  }
  function start(){
    document.documentElement.lang=language.current();
    if(language.current()!=="ja")apply();
    if(window.parent!==window)return;
    const main=document.querySelector("main");
    if(!main)return;
    const label=document.createElement("label");
    label.className="page-language";
    label.append(language.text("表示言語","Display language") + " ");
    const select=document.createElement("select");
    select.replaceChildren(...language.codes.map(code=>new Option(language.names[code],code)));
    select.value=language.current();
    select.addEventListener("change",()=>{
      if(language.save(select.value))location.reload();
      else select.value=language.current();
    });
    const css=document.createElement("link");
    css.rel="stylesheet";css.href=stylesheet.href;document.head.append(css);
    label.append(select);
    const nav=main.querySelector(":scope > nav");
    if(nav)nav.append(label);else main.prepend(label);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();
