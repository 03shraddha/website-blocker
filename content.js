// content.js — Website Blocker Content Script
//
// Runs at document_start on every http/https page and swaps a blocked site
// for the block screen. Also runs on pageshow, because the Back button can
// restore a page from memory without loading it again.

async function checkPage() {
  try {
    if (!location.hostname) return;
    if (isBlocked(await getState(), location.hostname)) {
      window.location.replace(blockPageUrl(location.href));
    }
  } catch (e) {
    // Silent fail — never break page loading.
  }
}

checkPage();
window.addEventListener("pageshow", (e) => { if (e.persisted) checkPage(); });
