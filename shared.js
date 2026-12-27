// shared.js — rules used by the service worker, content script, popup and block page.
//
// Storage:
//   sync.blockedDomains  ["x.com", ...]          the block list
//   local.unlocks        { "x.com": <ms time> }  when each temporary unlock ends

const UNLOCK_MINUTES = 5;

const normalize = (h) => h.toLowerCase().replace(/^www\./, "");

// "x.com" covers x.com, www.x.com and pro.x.com, but not netflix.com.
function domainCovers(domain, hostname) {
  const d = normalize(domain);
  const h = normalize(hostname);
  return h === d || h.endsWith("." + d);
}

const coveringDomains = (blockedDomains, hostname) =>
  blockedDomains.filter((d) => domainCovers(d, hostname));

const isUnlocked = (unlocks, domain) => (unlocks[domain] || 0) > Date.now();

async function getState() {
  const [{ blockedDomains = [] }, { unlocks = {} }] = await Promise.all([
    chrome.storage.sync.get("blockedDomains"),
    chrome.storage.local.get("unlocks"),
  ]);
  return { blockedDomains, unlocks };
}

// Blocked if any entry that covers the host has no running unlock.
function isBlocked({ blockedDomains, unlocks }, hostname) {
  return coveringDomains(blockedDomains, hostname).some((d) => !isUnlocked(unlocks, d));
}

const blockPageUrl = (url) =>
  chrome.runtime.getURL("blocked.html") + "?url=" + encodeURIComponent(url);
