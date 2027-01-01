(function(root){
  "use strict";
  const settingsKey="ryotei-navi-settings-v1";
  const keys=["表示言語","設定","日本語版カード図鑑","海外版カード図鑑","カード検索","検索","カード名","パック","レアリティ","デッキ作成","マイコレクション","お気に入り","データ","所持","◀ もどる","◀ まえ","つぎ ▶","購入先を探す","サプライ図鑑","買取メモ","日本語版と海外版の違い","カード相場","カードガイド","YouTube動画","ライブ配信","ブログ","プロフィール"];
  const languages={
    ja:["日本語"], en:["English"],
    "zh-Hans":["简体中文","显示语言","设置","日文卡牌图鉴","海外版卡牌图鉴","搜索卡牌","搜索","卡牌名称","卡包","稀有度","构筑卡组","我的收藏","收藏夹","详情","持有","◀ 返回","◀ 上一页","下一页 ▶","购买渠道","配件图鉴","出售清单","日文版与海外版的区别", "卡牌价格", "卡牌指南", "YouTube 视频", "直播", "博客", "个人资料"],
    "zh-Hant":["繁體中文","顯示語言","設定","日文卡牌圖鑑","海外版卡牌圖鑑","搜尋卡牌","搜尋","卡牌名稱","卡包","稀有度","組建牌組","我的收藏","最愛","詳細資料","持有","◀ 返回","◀ 上一頁","下一頁 ▶","購買管道","配件圖鑑","出售清單","日文版與海外版的差異", "卡牌價格", "卡牌指南", "YouTube 影片", "直播", "部落格", "個人資料"],
    ko:["한국어","표시 언어","설정","일본어 카드 도감","해외판 카드 도감","카드 검색","검색","카드 이름","세트","희귀도","덱 만들기","내 컬렉션","즐겨찾기","상세 정보","보유","◀ 뒤로","◀ 이전","다음 ▶","구매처","액세서리 도감","판매 목록","일본판과 해외판 비교", "카드 시세", "카드 가이드", "YouTube 동영상", "라이브 방송", "블로그", "프로필"],
    th:["ไทย","ภาษาที่แสดง","การตั้งค่า","สารานุกรมการ์ดภาษาญี่ปุ่น","สารานุกรมการ์ดต่างประเทศ","ค้นหาการ์ด","ค้นหา","ชื่อการ์ด","ชุดการ์ด","ระดับความหายาก","จัดเด็ค","คอลเลกชันของฉัน","รายการโปรด","รายละเอียด","การ์ดที่มี","◀ กลับ","◀ ก่อนหน้า","ถัดไป ▶","แหล่งซื้อ","รายการอุปกรณ์เสริม","รายการขาย","เปรียบเทียบการ์ดญี่ปุ่นกับต่างประเทศ", "ราคาการ์ด", "คู่มือการ์ด", "วิดีโอ YouTube", "ถ่ายทอดสด", "บล็อก", "โปรไฟล์"],
    id:["Bahasa Indonesia","Bahasa tampilan","Pengaturan","Katalog kartu Jepang","Katalog kartu internasional","Cari kartu","Cari","Nama kartu","Set","Kelangkaan","Susun deck","Koleksi saya","Favorit","Detail","Dimiliki","◀ Kembali","◀ Sebelumnya","Berikutnya ▶","Tempat membeli","Katalog aksesori","Daftar jual","Perbandingan cetakan Jepang dan internasional", "Harga kartu", "Panduan kartu", "Video YouTube", "Siaran langsung", "Blog", "Profil"],
    fr:["Français","Langue d’affichage","Paramètres","Catalogue des cartes japonaises","Catalogue international","Rechercher des cartes","Rechercher","Nom de la carte","Extension","Rareté","Créer un deck","Ma collection","Favoris","Détails","Cartes possédées","◀ Retour","◀ Précédent","Suivant ▶","Où acheter","Catalogue d’accessoires","Liste de vente","Éditions japonaises et internationales", "Prix des cartes", "Guides des cartes", "Vidéos YouTube", "Diffusions en direct", "Blog", "Profil"],
    de:["Deutsch","Anzeigesprache","Einstellungen","Japanischer Kartenkatalog","Internationaler Kartenkatalog","Karten suchen","Suchen","Kartenname","Set","Seltenheit","Deck erstellen","Meine Sammlung","Favoriten","Details","Im Besitz","◀ Zurück","◀ Zurück","Weiter ▶","Kaufmöglichkeiten","Zubehörkatalog","Verkaufsliste","Japanische und internationale Ausgaben", "Kartenpreise", "Kartenratgeber", "YouTube-Videos", "Livestreams", "Blog", "Profil"],
    it:["Italiano","Lingua di visualizzazione","Impostazioni","Catalogo delle carte giapponesi","Catalogo internazionale","Cerca carte","Cerca","Nome della carta","Espansione","Rarità","Crea un mazzo","La mia collezione","Preferiti","Dettagli","Carte possedute","◀ Indietro","◀ Precedente","Successivo ▶","Dove acquistare","Catalogo accessori","Lista di vendita","Edizioni giapponesi e internazionali", "Prezzi delle carte", "Guide alle carte", "Video di YouTube", "Dirette", "Blog", "Profilo"],
    es:["Español","Idioma de la interfaz","Ajustes","Catálogo de cartas japonesas","Catálogo internacional","Buscar cartas","Buscar","Nombre de la carta","Expansión","Rareza","Crear una baraja","Mi colección","Favoritos","Detalles","Cartas en propiedad","◀ Volver","◀ Anterior","Siguiente ▶","Dónde comprar","Catálogo de accesorios","Lista de venta","Ediciones japonesas e internacionales", "Precios de cartas", "Guías de cartas", "Vídeos de YouTube", "Directos", "Blog", "Perfil"],
    "es-419":["Español (Latinoamérica)","Idioma de la interfaz","Configuración","Catálogo de cartas japonesas","Catálogo internacional","Buscar cartas","Buscar","Nombre de la carta","Expansión","Rareza","Crear un mazo","Mi colección","Favoritos","Detalles","Cartas que tengo","◀ Volver","◀ Anterior","Siguiente ▶","Dónde comprar","Catálogo de accesorios","Lista de venta","Ediciones japonesas e internacionales", "Precios de cartas", "Guías de cartas", "Videos de YouTube", "Transmisiones en vivo", "Blog", "Perfil"],
    pt:["Português","Idioma da interface","Configurações","Catálogo de cartas japonesas","Catálogo internacional","Buscar cartas","Buscar","Nome da carta","Expansão","Raridade","Montar um baralho","Minha coleção","Favoritos","Detalhes","Cartas que tenho","◀ Voltar","◀ Anterior","Próximo ▶","Onde comprar","Catálogo de acessórios","Lista de venda","Edições japonesas e internacionais", "Preços das cartas", "Guias de cartas", "Vídeos do YouTube", "Transmissões ao vivo", "Blog", "Perfil"],
    nl:["Nederlands","Weergavetaal","Instellingen","Japanse kaartencatalogus","Internationale kaartencatalogus","Kaarten zoeken","Zoeken","Kaartnaam","Set","Zeldzaamheid","Deck bouwen","Mijn verzameling","Favorieten","Details","In bezit","◀ Terug","◀ Vorige","Volgende ▶","Waar te koop","Accessoirecatalogus","Verkooplijst","Japanse en internationale uitgaven", "Kaartprijzen", "Kaartgidsen", "YouTube-video’s", "Livestreams", "Blog", "Profiel"],
    ru:["Русский","Язык интерфейса","Настройки","Каталог японских карт","Международный каталог","Поиск карт","Поиск","Название карты","Набор","Редкость","Собрать колоду","Моя коллекция","Избранное","Сведения","Мои карты","◀ Назад","◀ Предыдущая","Следующая ▶","Где купить","Каталог аксессуаров","Список на продажу","Японские и международные издания", "Цены на карты", "Руководства по картам", "Видео на YouTube", "Прямые эфиры", "Блог", "Профиль"],
    pl:["Polski","Język interfejsu","Ustawienia","Katalog kart japońskich","Katalog międzynarodowy","Szukaj kart","Szukaj","Nazwa karty","Zestaw","Rzadkość","Zbuduj talię","Moja kolekcja","Ulubione","Szczegóły","Posiadane karty","◀ Wróć","◀ Poprzednia","Następna ▶","Gdzie kupić","Katalog akcesoriów","Lista sprzedaży","Wydania japońskie i międzynarodowe", "Ceny kart", "Poradniki", "Filmy na YouTube", "Transmisje na żywo", "Blog", "Profil"],
  };
  const codes=Object.keys(languages);
  const names=Object.fromEntries(codes.map(code=>[code,languages[code][0]]));
  const latinAmericanSpanish=new Set([
    "419","AR","BO","BZ","CL","CO","CR","CU","DO","EC","GT","HN","MX","NI","PA","PE","PR","PY","SV","US","UY","VE",
  ]);
  function resolve(saved){
    if(codes.includes(saved))return saved;
    for(const tag of [...(navigator.languages || []),navigator.language]){
      if(!tag)continue;
      try{
        const locale=new Intl.Locale(tag);
        if(codes.includes(locale.baseName))return locale.baseName;
        if(locale.language==="zh")return locale.maximize().script==="Hant"?"zh-Hant":"zh-Hans";
        if(locale.language==="es"&&latinAmericanSpanish.has(locale.region))return "es-419";
        if(codes.includes(locale.language))return locale.language;
      }catch{continue;}
    }
    return "ja";
  }
  function current(){
    const code=root.RN_STORE?.settings.language;
    if(code)return resolve(code);
    try{return resolve(JSON.parse(localStorage.getItem(settingsKey))?.language);}
    catch{return resolve();}
  }
  function text(japanese,english=japanese){
    const code=current();
    if(code==="ja")return japanese;
    const index=keys.indexOf(japanese);
    const shared=index<0?undefined:languages[code][index+1];
    return shared || root.RN_LOCALE_COPY?.(code,japanese) || english;
  }
  function save(code){
    if(!Object.hasOwn(languages,code))return false;
    try{
      const settings=JSON.parse(localStorage.getItem(settingsKey))||{};
      localStorage.setItem(settingsKey,JSON.stringify({...settings,language:code}));
      return true;
    }catch{return false;}
  }
  root.RN_LANG={codes,names,resolve,current,text,save};
})(window);
