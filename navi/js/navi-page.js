(function(){
  const root = document.documentElement;
  root.lang = window.RN_LANG?.current() || root.lang;
  try {
    const saved = JSON.parse(localStorage.getItem("ryotei-navi-settings-v1"));
    root.dataset.theme = saved?.theme || "digital";
    if(window.parent !== window && window.parent.location.origin === location.origin){
      root.dataset.theme = window.parent.document.documentElement.dataset.theme || root.dataset.theme;
      root.dataset.naviEmbedded = "";
    }
  }catch { root.dataset.theme = "digital"; }
  if(!root.hasAttribute("data-navi-embedded")){
    const analytics=document.createElement("script");
    analytics.src=new URL("analytics.js?v=3",document.currentScript.src);
    analytics.async=true;
    document.head.appendChild(analytics);
    return;
  }
  const frame = window.frameElement;
  document.addEventListener("click", event => {
    if(event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.("a[href]");
    if(!link || link.hasAttribute("download")) return;
    const destination = new URL(link.href);
    if(destination.origin !== location.origin && /^https?:$/.test(destination.protocol)){
      link.target = "_blank";
      link.relList.add("noopener");
      return;
    }
    const handled = !frame.dispatchEvent(new CustomEvent("navi-link", {
      cancelable:true, detail:{href:destination.href, label:link.textContent.trim()},
    }));
    if(handled) event.preventDefault();
  });
  document.addEventListener("keydown", event => {
    if(event.key !== "Escape" || event.defaultPrevented || event.target.matches("input, select, textarea")) return;
    event.preventDefault();
    frame.dispatchEvent(new CustomEvent("navi-back"));
  });
})();
