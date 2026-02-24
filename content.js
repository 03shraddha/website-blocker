// content.js — Focus Gate Content Script
//
// Runs at document_start on every http/https page, before any page
// content renders. Checks if the domain is blocked and immediately
// replaces the navigation with the block screen.
//
// window.location.replace() at document_start happens before the page
// has painted anything, so the user never sees the blocked site.

(async function () {
  try {
    const hostname = location.hostname.replace(/^www\./, "");
    if (!hostname) return;

    const { blockedDomains = [] } = await chrome.storage.sync.get("blockedDomains");

    const isBlocked = blockedDomains.some(
      (d) => d.replace(/^www\./, "") === hostname
    );

    if (!isBlocked) return;

    // Pass the full original URL to blocked.html via an encoded query param.
    // encodeURIComponent handles all characters including &, ?, #, etc.
    const blockUrl =
      chrome.runtime.getURL("blocked.html") +
      "?url=" +
      encodeURIComponent(location.href);

    window.location.replace(blockUrl);

  } catch (e) {
    // Silent fail — never break page loading.
  }
})();
