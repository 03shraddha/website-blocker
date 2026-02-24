// background.js — Website Blocker Service Worker
//
// Handles storage reads/writes only.
// The actual blocking is done by content.js (content script) which runs
// at document_start on every http/https page.

const normalize = (h) => h.replace(/^www\./, "");

// Handle messages from blocked.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  if (message.type === "unlockDomain") {
    handleUnlock(message.domain)
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true; // keep channel open for async response
  }
});

async function handleUnlock(domain) {
  if (!domain) throw new Error("No domain provided");
  const { blockedDomains = [] } = await chrome.storage.sync.get("blockedDomains");
  const updated = blockedDomains.filter(
    (d) => normalize(d) !== normalize(domain)
  );
  await chrome.storage.sync.set({ blockedDomains: updated });
}
