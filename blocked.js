// blocked.js — Website Blocker Block Screen Logic
//
// The original URL is passed as ?url=<encoded> by content.js.
// The domain is extracted from that URL.
// ?mode=remove (from the popup) takes the domain off the list for good.
// Without it, the site opens for UNLOCK_MINUTES and is then blocked again.

(function () {

  // ── 1. Read original URL from query param ────────────────────────────────
  const params      = new URLSearchParams(window.location.search);
  const encodedUrl  = params.get("url");
  const originalUrl = encodedUrl || null; // URLSearchParams already decodes it
  const removing    = params.get("mode") === "remove";

  const domainLabel = document.getElementById("blocked-domain-label");
  let blockedDomain = "";

  if (originalUrl) {
    try {
      blockedDomain = new URL(originalUrl).hostname.replace(/^www\./, "");
      domainLabel.textContent = blockedDomain;
    } catch {
      domainLabel.textContent = "blocked site";
    }
  } else {
    domainLabel.textContent = "blocked site";
  }

  const buttonLabel = removing ? "Remove from list" : `Open for ${UNLOCK_MINUTES} minutes`;
  document.getElementById("submit-btn").textContent = buttonLabel;
  document.getElementById("footer").textContent = removing
    ? "Website Blocker — this site will stay unblocked"
    : `Website Blocker — blocks again after ${UNLOCK_MINUTES} minutes`;

  // ── 2. Word counter ──────────────────────────────────────────────────────
  const MIN_WORDS = 6;
  const textarea  = document.getElementById("intention-input");
  const counter   = document.getElementById("word-counter");
  const submitBtn = document.getElementById("submit-btn");
  const errorMsg  = document.getElementById("error-msg");

  function countWords(text) {
    return text.trim().split(/\s+/).filter(Boolean).length;
  }

  textarea.addEventListener("input", () => {
    const count = countWords(textarea.value);
    errorMsg.textContent = "";

    if (count === 0) {
      counter.textContent = "";
      counter.className   = "counter";
      submitBtn.disabled  = true;
    } else if (count < MIN_WORDS) {
      counter.textContent = `${count} / ${MIN_WORDS} words`;
      counter.className   = "counter warn";
      submitBtn.disabled  = true;
    } else {
      counter.textContent = `${count} words ✓`;
      counter.className   = "counter valid";
      submitBtn.disabled  = false;
    }
  });

  // ── 3. Submit: unlock domain → redirect back ─────────────────────────────
  submitBtn.addEventListener("click", async () => {
    if (countWords(textarea.value) < MIN_WORDS) {
      errorMsg.textContent = `// ERR: minimum ${MIN_WORDS} words required`;
      return;
    }

    if (!blockedDomain) {
      errorMsg.textContent = "// ERR: unknown domain — please close this tab";
      return;
    }

    submitBtn.disabled    = true;
    submitBtn.textContent = "UNLOCKING...";
    errorMsg.textContent  = "";

    try {
      const res = await chrome.runtime.sendMessage(
        removing
          ? { type: "removeDomain", domain: blockedDomain }
          : { type: "unlockHost", host: blockedDomain }
      );

      if (!res || !res.success) throw new Error(res?.error || "unlock failed");

      // Redirect back to the exact original URL (or homepage as fallback)
      window.location.href = originalUrl || `https://${blockedDomain}/`;

    } catch (err) {
      errorMsg.textContent  = `// ERR: ${err.message}`;
      submitBtn.disabled    = false;
      submitBtn.textContent = buttonLabel;
    }
  });

})();
