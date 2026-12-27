// background.js — Website Blocker Service Worker
//
// Changes the block list, times the temporary unlocks, and closes off tabs
// that are already open. content.js handles pages as they load.

importScripts("shared.js");

const ALARM_PREFIX = "reblock:";

const handlers = {
  blockDomain:  ({ domain }) => blockDomain(domain),
  unlockHost:   ({ host })   => unlockHost(host),
  removeDomain: ({ domain }) => removeDomain(domain),
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = handlers[message.type];
  if (!handler) return;
  handler(message)
    .then(() => sendResponse({ success: true }))
    .catch((err) => sendResponse({ success: false, error: err.message }));
  return true; // keep channel open for async response
});

// Add a domain. If it is on the list but unlocked, end the unlock now.
async function blockDomain(domain) {
  if (!domain) throw new Error("No domain provided");
  const { blockedDomains, unlocks } = await getState();
  const covering = coveringDomains(blockedDomains, domain);

  if (covering.length === 0) {
    await chrome.storage.sync.set({ blockedDomains: [...blockedDomains, normalize(domain)] });
  }
  for (const d of covering) {
    delete unlocks[d];
    await chrome.alarms.clear(ALARM_PREFIX + d);
  }
  await chrome.storage.local.set({ unlocks });
  await blockOpenTabs();
}

// Open a site for UNLOCK_MINUTES. It stays on the list.
async function unlockHost(host) {
  if (!host) throw new Error("No domain provided");
  const { blockedDomains, unlocks } = await getState();
  const until = Date.now() + UNLOCK_MINUTES * 60 * 1000;

  for (const d of coveringDomains(blockedDomains, host)) {
    unlocks[d] = until;
    await chrome.alarms.create(ALARM_PREFIX + d, { when: until });
  }
  await chrome.storage.local.set({ unlocks });
}

// Take a domain off the list for good.
async function removeDomain(domain) {
  if (!domain) throw new Error("No domain provided");
  const { blockedDomains, unlocks } = await getState();
  delete unlocks[domain];
  await chrome.alarms.clear(ALARM_PREFIX + domain);
  await chrome.storage.local.set({ unlocks });
  await chrome.storage.sync.set({
    blockedDomains: blockedDomains.filter((d) => normalize(d) !== normalize(domain)),
  });
}

// Send every open tab on a blocked site to the block page.
async function blockOpenTabs() {
  const state = await getState();
  const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
  await Promise.all(
    tabs
      .filter((tab) => isBlocked(state, new URL(tab.url).hostname))
      // The tab may close before the update runs. Ignore that error.
      .map((tab) => chrome.tabs.update(tab.id, { url: blockPageUrl(tab.url) }).catch(() => {}))
  );
}

// Chrome can drop alarms on restart, so set them again from storage.
async function restore() {
  const { unlocks } = await getState();
  for (const [d, until] of Object.entries(unlocks)) {
    if (until > Date.now()) await chrome.alarms.create(ALARM_PREFIX + d, { when: until });
  }
  await blockOpenTabs();
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name.startsWith(ALARM_PREFIX)) blockOpenTabs();
});
chrome.runtime.onInstalled.addListener(restore);
chrome.runtime.onStartup.addListener(restore);

// Covers list changes that arrive from another computer through Chrome sync.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.blockedDomains) blockOpenTabs();
});
