// content.js — Website Blocker Content Script
//
// Runs at document_start on every http/https page and swaps a blocked site
// for the block screen. Also runs on pageshow, because the Back button can
// restore a page from memory without loading it again.
// On a listed site that is open, it counts the time the page is on screen.

async function checkPage() {
  try {
    if (!location.hostname) return;
    if (decide(await getState(), location.hostname)) {
      window.location.replace(blockPageUrl(location.href));
    }
  } catch (e) {
    // Silent fail — never break page loading.
  }
}

checkPage();
window.addEventListener("pageshow", (e) => { if (e.persisted) checkPage(); });

const timer = setInterval(async () => {
  if (!chrome.runtime?.id) return clearInterval(timer); // the extension was reloaded
  if (document.visibilityState !== "visible") return;
  try {
    const { blockedDomains = [] } = await chrome.storage.sync.get("blockedDomains");
    if (coveringDomains(blockedDomains, location.hostname).length === 0) return;
    await chrome.runtime.sendMessage({ type: "tick", host: location.hostname });
  } catch (e) {
    // The service worker may be restarting. The next tick tries again.
  }
}, TICK_SECONDS * 1000);
