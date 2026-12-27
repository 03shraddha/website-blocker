# Website Blocker — Chrome Extension

A minimal Chrome extension that blocks distracting websites. To open a blocked site, you must type what you should be doing instead (minimum 6 words). The site opens for 5 minutes, then the extension blocks it again.

---

## How to install locally

> No Chrome Web Store needed. Takes about 60 seconds.

**Step 1 — Download the code**

Click the green **Code** button on this GitHub page → **Download ZIP** → unzip the folder anywhere on your computer.

Or with git:
```
git clone https://github.com/YOUR_USERNAME/website-blocker.git
```

**Step 2 — Open Chrome Extensions**

Go to `chrome://extensions/` in your browser.

**Step 3 — Enable Developer Mode**

Toggle **Developer mode** on (top-right corner of the page).

**Step 4 — Load the extension**

Click **Load unpacked** → select the unzipped folder → click **Select Folder**.

The extension icon will appear in your Chrome toolbar. If you don't see it, click the puzzle piece icon and pin it.

---

## How to use

1. Navigate to any website you want to block
2. Click the **Website Blocker** icon in your toolbar
3. Click **Block This Website**
4. Every open tab on that site changes to the block screen, and so does every new visit. Subdomains are blocked too: `x.com` also covers `pro.x.com`
5. To open the site for 5 minutes: type at least 6 words describing what you should be doing, then click **Open for 5 minutes**
6. To block it again sooner: open the popup on that site and click **Block This Website**
7. To take a site off the list for good: click **[✕]** next to it in the popup, type your 6 words, then click **Remove from list**

To change the 5 minutes, edit `UNLOCK_MINUTES` in `shared.js`, then reload the extension at `chrome://extensions/`.

---

## Files

| File | Purpose |
|------|---------|
| `manifest.json` | Extension config (MV3) |
| `shared.js` | Shared rules: domain matching, unlock length |
| `background.js` | Service worker — edits the list, times unlocks, blocks open tabs |
| `content.js` | Runs on every page, checks if site is blocked |
| `popup.html/js` | Extension popup UI |
| `blocked.html/js` | Block screen with intention input |
| `icons/` | Extension icons |
