# Website Blocker — Chrome Extension

A minimal Chrome extension that blocks distracting websites. To unblock a site, you must type what you should be doing instead (minimum 6 words). No shortcuts.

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
4. Try visiting that site — you'll hit the block screen
5. To unblock: type at least 6 words describing what you should actually be doing, then click **Override Access**
6. The site is removed from your blocklist and you're redirected there
7. To re-block it, open the popup and block it again

---

## Files

| File | Purpose |
|------|---------|
| `manifest.json` | Extension config (MV3) |
| `background.js` | Service worker — handles unblock messages |
| `content.js` | Runs on every page, checks if site is blocked |
| `popup.html/js` | Extension popup UI |
| `blocked.html/js` | Block screen with intention input |
| `icons/` | Extension icons |
