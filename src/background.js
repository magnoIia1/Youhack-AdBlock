"use strict";

const defaultSettings = {
  enabled: true,
  topAds: true,
  pageAds: true
};

const rules = {
  main: "youhack_core_ads",
  side: "youhack_side_ads",
  page: "youhack_page_ads"
};

async function updateRules(settings) {
  if (!chrome.declarativeNetRequest?.updateEnabledRulesets) return;

  const allRules = [rules.main, rules.side, rules.page];
  const enabledRules = [];

  if (settings.enabled !== false) {
    enabledRules.push(rules.main, rules.side);

    if (settings.pageAds !== false) {
      enabledRules.push(rules.page);
    }
  }

  const disabledRules = allRules.filter((id) => !enabledRules.includes(id));

  try {
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: enabledRules,
      disableRulesetIds: disabledRules
    });
  } catch (error) {
    console.warn("YouHack AdBlock: ошибка при обновлении правил", error);
  }
}

function syncRules() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(defaultSettings, async (settings) => {
      await updateRules(settings);
      resolve();
    });
  });
}

chrome.runtime.onInstalled.addListener(syncRules);
chrome.runtime.onStartup.addListener(syncRules);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;

  const changed = Object.keys(defaultSettings).some((key) => changes[key]);
  if (changed) syncRules();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "YHAB_SYNC_RULESETS") return false;

  syncRules()
    .then(() => sendResponse({ ok: true }))
    .catch(() => sendResponse({ ok: false }));

  return true;
});
