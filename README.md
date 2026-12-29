<table align="right"><tr><td><img width="400" src="docs/demo.gif" alt="Blocking x.com, then typing six words and opening it for 30 minutes"><br><sub>The page behind the popup is a stand-in.</sub></td></tr></table>

# Website Blocker — Chrome Extension

> **This now lives in [Boyle](https://github.com/03shraddha/readaloud-bulbul).** Boyle has the site blocker, the timer and the YouTube cleanup, and it also reads pages aloud and hides ads. New work happens there. If you install Boyle, remove this extension, because both would act on the same pages.

A Chrome extension that blocks distracting websites and cleans up YouTube. Block a site, give it a daily limit, or add a pause before it opens. To open a blocked site, you must type what you should be doing instead (minimum 6 words).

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

### Sites

1. Go to a website, click the **Website Blocker** icon, pick a rule and click **add to my list**
2. The rule decides what happens:
   - **always block it**: the block screen shows. Type at least 6 words about what you should be doing to open the site. You choose how long: 5 minutes, 30 minutes, your own number up to 600, or until you block it again. The screen remembers your last choice
   - **limit it each day**: the site is open until your minutes for the day run out, then it is blocked
   - **pause before it opens**: you wait 10 seconds, then choose. You are not asked again for 10 minutes
3. A rule covers subdomains too: `x.com` also covers `pro.x.com`. Tabs that are already open are blocked as well
4. To block an open site again before its time is up, click the icon on that site and click **block it again now**. **lock in** also ends every open site
5. To change a rule, use the menu under the site in the list. To take a site off, click **remove**

Any change that makes a site easier to open asks for your 6 words first.

### Plan

- **lock in**: blocks your whole list for 25 minutes, 1 hour or 2 hours. Until it ends you can't open, change or remove a site
- **block only at set hours**: your list applies on the days and hours you pick, and is open outside them. A range such as 22:00 to 06:00 runs past midnight

### Your week

Click **your week** in the popup. For the last 7 days it shows how often each site stopped you, how often you opened it, the time you spent, and what you typed. This stays on your computer and is deleted after 30 days.

Time counts while a listed site is on screen. The lengths above are settings at the top of `shared.js`. Reload the extension at `chrome://extensions/` after you change them.

### YouTube

Open the popup on YouTube, or click the **youtube** tab in it. Each switch hides one thing: Shorts, the home feed, the sidebar, end screens, comments and more. Changes apply at once. It also works on YouTube videos embedded in other sites. **clean up youtube** turns the whole section on or off.

This is separate from blocking. To block YouTube completely, add it to your list in the **sites** tab.

### Timer

Click the **timer** tab, pick 10, 15 or 30 minutes or your own number up to 600, and click **start the timer**. The countdown stays on top of every website you open, in full screen too. Drag it where you like; it stays there on the next page. Every tab shows the same time.

At zero, **change tab** takes you to the last tab you used on another site. On YouTube the video is paused as well. Chrome does not allow extensions on its own pages, such as a new tab or settings, so the timer keeps counting there but does not show.

---

## Files

| File | Purpose |
|------|---------|
| `manifest.json` | Extension config (MV3) |
| `shared.js` | The rules: matching, limits, hours, and the decision to block |
| `background.js` | Makes every change, times unlocks, counts time, keeps history |
| `content.js` | Runs on every page: checks the rules and counts time |
| `popup.html/js/css` | Popup and its **sites** tab |
| `plan.js` | The **plan** tab |
| `tabs.js` | Switches between the popup tabs |
| `timer.js` | The timer on top of every website |
| `timer-popup.js` | The **timer** tab |
| `ask-why.js` | Asks for the 6 words in the popup |
| `blocked.html/js` | Block, limit, pause and lock-in screens |
| `week.html/js` | The **your week** page |
| `theme.css` | Colors and type |
| `youtube/` | YouTube settings, page rules and the **youtube** tab |
| `icons/` | Extension icons |
