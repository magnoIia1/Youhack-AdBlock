import { readFile } from "node:fs/promises";
import vm from "node:vm";

const src = new URL("../src/", import.meta.url);

function check(value, message) {
  if (!value) throw new Error(message);
}

async function read(name) {
  return readFile(new URL(name, src), "utf8");
}

const manifestFiles = ["manifest.chromium.json", "manifest.firefox.json"];

for (const name of manifestFiles) {
  const manifest = JSON.parse(await read(name));

  check(manifest.manifest_version === 3, `${name}: нужен Manifest V3`);
  check(manifest.version === "1.5.4", `${name}: неправильная версия`);
  check(manifest.content_scripts?.[0]?.all_frames === false, `${name}: content script не должен работать во фреймах`);
  check(manifest.content_scripts?.[0]?.matches?.some((item) => item.includes("youhack.vip")), `${name}: нет youhack.vip`);

  const ruleSets = manifest.declarative_net_request?.rule_resources || [];
  check(ruleSets.length === 3, `${name}: должно быть три набора сетевых правил`);
}

const ruleFiles = ["rules.json", "rules.side.json", "rules.page.json"];
let rulesCount = 0;

for (const name of ruleFiles) {
  const rules = JSON.parse(await read(name));
  const ids = new Set();

  for (const rule of rules) {
    check(!ids.has(rule.id), `${name}: повторяется id ${rule.id}`);
    check(rule.action?.type === "block", `${name}: правило ${rule.id} не блокирует запрос`);
    ids.add(rule.id);
  }

  rulesCount += rules.length;
}

for (const name of ["background.js", "content.js", "popup.js"]) {
  new vm.Script(await read(name), { filename: name });
}

const content = await read("content.js");
check(content.includes("yhab-block-side"), "content.js: нет блокировки боковых баннеров");
check(content.includes("yhab-block-top"), "content.js: нет блокировки верхних баннеров");
check(content.includes("yhab-block-page"), "content.js: нет блокировки рекламы на странице");
check(content.includes("YHAB_GET_STATS"), "content.js: popup не сможет получить статистику");
check(!content.includes("MutationObserver"), "content.js: MutationObserver снова появился");

const css = await read("content.css");
check(css.includes(".kosim1") && css.includes(".kosim2"), "content.css: нет боковых баннеров");
check(css.includes('[id^="nodeDescription-"] a > img'), "content.css: нет баннеров в описании разделов");
check(css.includes(".yhnAd"), "content.css: нет новых баннеров внутри разделов");
check(css.includes('.publicTabs > a.navLink[style*="background"]'), "content.css: нет новых баннеров в верхнем меню");
check(css.includes("steamaccounts_market_bot"), "content.css: нет верхних мини-баннеров");

const popupHtml = await read("popup.html");
check(popupHtml.includes('id="topAds"'), "popup.html: нет настройки верхней рекламы");
check(popupHtml.includes('id="pageAds"'), "popup.html: нет настройки рекламы на странице");
check(!popupHtml.includes("sideAds") && !popupHtml.includes("По бокам"), "popup.html: вернулась удалённая кнопка по бокам");

const logo = await read("icons/youhack-logo.svg");
check(logo.includes("#FC3E2B"), "В логотипе нет фирменного красного цвета");

console.log(`Всё нормально: ${manifestFiles.length} манифеста и ${rulesCount} сетевых правил.`);
