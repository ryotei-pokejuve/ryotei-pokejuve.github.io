(function(){
  "use strict";
  // Set the GA4 web stream measurement ID here once it has been issued.
  const measurementId="G-CGCQLMCPF3";
  if(!/^G-[A-Z0-9]+$/.test(measurementId)||location.hostname!=="ryotei.blog"||window.parent!==window||navigator.globalPrivacyControl||navigator.doNotTrack==="1")return;
  window.dataLayer=window.dataLayer||[];
  function gtag(){window.dataLayer.push(arguments);}
  const script=document.createElement("script");
  script.async=true;
  script.src="https://www.googletagmanager.com/gtag/js?id="+encodeURIComponent(measurementId);
  document.head.appendChild(script);
  gtag("js",new Date());
  gtag("config",measurementId,{send_page_view:true,page_location:location.origin+location.pathname,allow_google_signals:false,allow_ad_personalization_signals:false});
  const cleanPath=value=>{
    const url=new URL(value,location.origin);
    return url.origin===location.origin?url.pathname:"/";
  };
  const pageView=(path,title)=>gtag("event","page_view",{page_location:location.origin+cleanPath(path),page_title:title});
  const merchantDomains = {
    "amazon.co.jp":"amazon", "amzn.to":"amazon", "amzn.asia":"amazon",
    "rakuten.co.jp":"rakuten", "yahoo.co.jp":"yahoo", "valuecommerce.com":"yahoo",
    "jp.mercari.com":"mercari", "suruga-ya.jp":"surugaya",
    "cardrush.media":"cardrush", "cardrush-pokemon.jp":"cardrush",
    "hare2buy.com":"hareruya2", "hareruya2.com":"hareruya2"
  };
  const watchedDocuments = new WeakSet();
  function watchMerchantLinks(doc){
    if(watchedDocuments.has(doc))return;
    watchedDocuments.add(doc);
    function record(event){
      if(event.type === "auxclick" && event.button !== 1)return;
      const link = event.target.closest?.("a[href]");
      if(!link)return;
      const url = new URL(link.href,doc.URL);
      if(url.protocol !== "https:")return;
      const domain = Object.keys(merchantDomains).find(value => url.hostname === value || url.hostname.endsWith("." + value));
      if(!domain)return;
      // A Yahoo direct link may still be waiting for LinkSwitch to convert it.
      const affiliate = link.relList.contains("sponsored") && domain !== "yahoo.co.jp";
      gtag("event","merchant_click",{
        merchant:merchantDomains[domain],
        link_type:affiliate?"affiliate":"store",
        page_location:location.origin+cleanPath(doc.URL)
      });
    }
    doc.addEventListener("click",record,true);
    doc.addEventListener("auxclick",record,true);
  }
  watchMerchantLinks(document);
  window.RN_ANALYTICS={
    watchMerchantLinks,
    screen(desc){
      if(desc.type==="page"&&desc.url){
        pageView(desc.url,desc.label||"りょていナビ");
      }else if(desc.type!=="list"||desc.items){
        // Track feature usage only; never pass search text or private memo contents.
        gtag("event","navi_screen",{screen_type:desc.type,feature:String(desc.name||"").slice(0,40)});
      }
    }
  };
})();
