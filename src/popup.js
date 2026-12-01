"use strict";

const enabledInput = document.querySelector("#enabled");
const topAdsInput = document.querySelector("#topAds");
const pageAdsInput = document.querySelector("#pageAds");
const statusText = document.querySelector("#status");
const countText = document.querySelector("#count");

const defaults = {
  enabled: true,
  topAds: true,
  pageAds: true
};

const youhackHost = /(^|\.)youhack\.(vip|top|ru)$/i;

function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(defaults, resolve);
  });
}

function saveSettings(value) {
  return new Promise((resolve) => {
    chrome.storage.sync.set(value, resolve);
  });
}

function getCurrentTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      resolve(tabs[0]);
    });
  });
}

function isYouHack(tab) {
  try {
    return youhackHost.test(new URL(tab.url).hostname);
  } catch {
    return false;
  }
}

function sendToTab(tabId, message) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (answer) => {
      if (chrome.runtime.lastError) {
        resolve(null);
      } else {
        resolve(answer || null);
      }
    });
  });
}

function syncNetworkRules() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "YHAB_SYNC_RULESETS" }, (answer) => {
      if (chrome.runtime.lastError) resolve(null);
      else resolve(answer || null);
    });
  });
}

function reloadTab(tabId) {
  return new Promise((resolve) => chrome.tabs.reload(tabId, {}, resolve));
}

function setZonesDisabled(disabled) {
  for (const input of [topAdsInput, pageAdsInput]) {
    input.disabled = disabled;
    input.closest(".zone-row").classList.toggle("is-disabled", disabled);
  }
}

async function refreshPopup() {
  const settings = await getSettings();
  const tab = await getCurrentTab();

  enabledInput.checked = settings.enabled !== false;
  topAdsInput.checked = settings.topAds !== false;
  pageAdsInput.checked = settings.pageAds !== false;
  setZonesDisabled(!enabledInput.checked);

  if (!isYouHack(tab)) {
    statusText.textContent = "Откройте сайт YouHack";
    countText.textContent = "0";
    return;
  }

  const stats = await sendToTab(tab.id, { type: "YHAB_GET_STATS" });
  countText.textContent = String(stats?.count || 0);
  statusText.textContent = enabledInput.checked ? "Защита активна" : "Защита выключена";
}

enabledInput.addEventListener("change", async () => {
  await saveSettings({ enabled: enabledInput.checked });
  await syncNetworkRules();

  // Когда разрешаем рекламу, старые заблокированные запросы нужно загрузить заново.
  if (!enabledInput.checked) {
    const tab = await getCurrentTab();
    if (isYouHack(tab)) await reloadTab(tab.id);
  }

  await refreshPopup();
});

topAdsInput.addEventListener("change", async () => {
  await saveSettings({ topAds: topAdsInput.checked });
  await refreshPopup();
});

pageAdsInput.addEventListener("change", async () => {
  await saveSettings({ pageAds: pageAdsInput.checked });
  await syncNetworkRules();

  if (!pageAdsInput.checked) {
    const tab = await getCurrentTab();
    if (isYouHack(tab)) await reloadTab(tab.id);
  }

  await refreshPopup();
});

refreshPopup();
