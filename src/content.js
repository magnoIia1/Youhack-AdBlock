(() => {
  "use strict";

  const defaults = {
    enabled: true,
    topAds: true,
    pageAds: true
  };

  const selectors = {
    side: ".kosim1,.kosim2,img[src*='/pic/TRUMP-LEFT.gif'],img[src*='/pic/TRUMP-RIGHT.gif']",
    top: ".publicTabs > a.navLink[style*='background'],a[href*='/threads/913558/'],a[href*='/posts/10558247/'],a[href*='steamaccounts_market_bot'],a[href*='utm_source=yhheader']",
    page: ".mobyaza,.yhAdvertisingSection,iframe[title*='Рекламный баннер' i],[role='region'][aria-label='Реклама' i],.siropuAds,ins.adsbygoogle,.yhnAd,[id^='nodeDescription-'] a > img"
  };

  const root = document.documentElement;
  let settings = { ...defaults };

  // Ставим классы сразу, чтобы реклама не мигала до чтения настроек.
  root.classList.add("yhab-block-side", "yhab-block-top", "yhab-block-page");

  function applySettings(newSettings) {
    settings = { ...settings, ...newSettings };

    root.classList.toggle("yhab-disabled", !settings.enabled);
    root.classList.toggle("yhab-block-side", settings.enabled);
    root.classList.toggle("yhab-block-top", settings.enabled && settings.topAds);
    root.classList.toggle("yhab-block-page", settings.enabled && settings.pageAds);
  }

  function countHiddenAds() {
    if (!settings.enabled) return 0;

    let count = document.querySelectorAll(selectors.side).length;

    if (settings.topAds) {
      count += document.querySelectorAll(selectors.top).length;
    }

    if (settings.pageAds) {
      count += document.querySelectorAll(selectors.page).length;
    }

    return count;
  }

  chrome.storage.sync.get(defaults, applySettings);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;

    const newSettings = {};

    for (const key of Object.keys(defaults)) {
      if (changes[key]) {
        newSettings[key] = changes[key].newValue !== false;
      }
    }

    applySettings(newSettings);
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== "YHAB_GET_STATS" && message?.type !== "YHAB_RESCAN") {
      return;
    }

    sendResponse({
      ...settings,
      count: countHiddenAds(),
      ok: true
    });
  });
})();
