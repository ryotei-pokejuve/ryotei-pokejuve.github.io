(function(){
  const t=window.RN_PAGE_TEXT;
  const id = location.hash.slice(1);
  const titles = {profile:t("プロフィール"), history:t("歴史"), sns:"SNS", achievements:t("実績")};
  const title = Object.hasOwn(titles, id) ? titles[id] : titles.profile;
  const section = window.SITE.PAGES[Object.hasOwn(titles, id) ? id : "profile"];
  document.title = title + "｜りょていナビ";
  document.getElementById("section-title").textContent = title;
  const body = document.getElementById("section-body");
  body.innerHTML = section.html();
  if(id === "achievements"){
    window.SITE.ytChannelInfo().then(info => {
      if(info){ section.onMount(); return; }
      const link = document.createElement("a");
      link.href = window.SITE.YOUTUBE_CHANNEL_URL + "/about";
      link.textContent = t("YouTubeでチャンネル情報を見る ↗");
      link.target = "_blank";
      link.rel = "noopener";
      document.querySelector(".yt-async")?.replaceChildren(link);
    });
  }else section.onMount?.();
})();
