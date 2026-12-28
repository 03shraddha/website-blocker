// background.js — Website Blocker Service Worker
//
// Makes every change to the list, rules, hours and lock-in, counts time spent,
// keeps the history, and closes off tabs that are already open.
// content.js handles pages as they load.

importScripts("shared.js");

const REBLOCK = "reblock:";
const HOURS   = "hours";

const handlers = {
  blockDomain, unlockHost, passPause, removeDomain, setRule, setSchedule, startLock, tick, logStop, clearHistory, leaveSite,
};

// Changes run one at a time, so two quick messages can't overwrite each other.
let queue = Promise.resolve();
function inTurn(job) {
  const result = queue.then(job);
  queue = result.catch(() => {});
  return result;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!Object.hasOwn(handlers, message.type)) return;
  inTurn(() => handlers[message.type](message, sender))
    .then(() => sendResponse({ success: true }))
    .catch((err) => sendResponse({ success: false, error: err.message }));
  return true; // keep channel open for async response
});

// ── Guards ─────────────────────────────────────────────────────────────────
function refuseIfLocked(state) {
  if (isLocked(state)) throw new Error(`you're locked in until ${clockTime(state.lockUntil)}`);
}
function requireWords(text) {
  if (countWords(text) < MIN_WORDS) throw new Error(`write at least ${MIN_WORDS} words`);
}

// ── The list ───────────────────────────────────────────────────────────────
// Add a domain. If it is on the list but unlocked, end the unlock now.
async function blockDomain({ domain, rule }) {
  if (!domain) throw new Error("no website given");
  const { blockedDomains, rules, unlocks } = await getState();
  const covering = coveringDomains(blockedDomains, domain);

  if (covering.length === 0) {
    const d = normalize(domain);
    await chrome.storage.sync.set({
      blockedDomains: [...blockedDomains, d],
      rules: { ...rules, [d]: cleanRule(rule) },
    });
  }
  await endUnlocks(unlocks, covering);
  await blockOpenTabs();
}

async function removeDomain({ domain, text }) {
  if (!domain) throw new Error("no website given");
  const state = await getState();
  refuseIfLocked(state);
  requireWords(text);
  await endUnlocks(state.unlocks, [domain]);
  delete state.rules[domain];
  await chrome.storage.sync.set({
    blockedDomains: state.blockedDomains.filter((d) => d !== domain),
    rules: state.rules,
  });
  await addLog(domain, "remove", text);
}

async function setRule({ domain, rule, text }) {
  const state = await getState();
  if (!state.blockedDomains.includes(domain)) throw new Error("that website is not on your list");
  refuseIfLocked(state);
  const next = cleanRule(rule);
  if (isLooserRule(ruleFor(state, domain), next)) {
    requireWords(text);
    await addLog(domain, "change", text);
  }
  await chrome.storage.sync.set({ rules: { ...state.rules, [domain]: next } });
  await blockOpenTabs();
}

// ── Opening a site ─────────────────────────────────────────────────────────
async function endUnlocks(unlocks, domains) {
  for (const d of domains) {
    delete unlocks[d];
    await chrome.alarms.clear(REBLOCK + d);
  }
  await chrome.storage.local.set({ unlocks });
}

// openFor is a number of minutes, or "forever" for "until i block it".
async function open(state, host, openFor) {
  const until = openFor === "forever" ? FOREVER : Date.now() + openFor * 60 * 1000;
  for (const d of coveringDomains(state.blockedDomains, host)) {
    state.unlocks[d] = until;
    if (until === FOREVER) await chrome.alarms.clear(REBLOCK + d);
    else await chrome.alarms.create(REBLOCK + d, { when: until });
  }
  await chrome.storage.local.set({ unlocks: state.unlocks });
}

// Open a site for the time picked on the block screen. It stays on the list.
async function unlockHost({ host, text, openFor }) {
  if (!host) throw new Error("no website given");
  const state = await getState();
  refuseIfLocked(state);
  requireWords(text);
  if (!isOpenFor(openFor)) throw new Error(`pick a time from 1 to ${MAX_UNLOCK_MINUTES} minutes`);
  const domain = decide(state, host)?.domain;
  await open(state, host, openFor);
  await chrome.storage.local.set({ openFor });
  if (domain) await addLog(domain, "open", text);
}

// Open a "pause" site after the wait.
async function passPause({ host }) {
  const state = await getState();
  refuseIfLocked(state);
  const verdict = decide(state, host);
  if (!verdict) return;
  if (verdict.reason !== "pause") throw new Error("this website is blocked, not paused");
  await open(state, host, PAUSE_PASS_MINUTES);
  await addLog(verdict.domain, "open");
}

// ── Lock-in and hours ──────────────────────────────────────────────────────
async function startLock({ minutes }) {
  const state = await getState();
  refuseIfLocked(state);
  if (!(minutes >= 1 && minutes <= 240)) throw new Error("pick a length up to 4 hours");
  if (state.blockedDomains.length === 0) throw new Error("add a website to your list first");
  await endUnlocks(state.unlocks, Object.keys(state.unlocks));
  await chrome.storage.local.set({ lockUntil: Date.now() + minutes * 60 * 1000 });
  await blockOpenTabs();
}

async function setSchedule({ schedule, text }) {
  const state = await getState();
  refuseIfLocked(state);
  const next = { on: Boolean(schedule.on), days: schedule.days, from: schedule.from, to: schedule.to };
  if (next.on && next.days.length === 0) throw new Error("pick at least one day");
  if (![next.from, next.to].every((t) => /^\d\d:\d\d$/.test(t))) throw new Error("fill in both times");
  if (isLooserSchedule(state.schedule, next)) {
    requireWords(text);
    await addLog("set hours", "change", text);
  }
  await chrome.storage.sync.set({ schedule: next });
  await armHours();
  await blockOpenTabs();
}

// Wake up when the set hours begin, to block tabs that are open then.
async function armHours() {
  const { schedule } = await getState();
  const start = nextStart(schedule);
  if (start) await chrome.alarms.create(HOURS, { when: start.getTime() });
  else await chrome.alarms.clear(HOURS);
}

// ── Time spent and history ─────────────────────────────────────────────────
const lastTick = {};

// content.js sends one of these every TICK_SECONDS while a listed site is on screen.
async function tick({ host }) {
  const state = await getState();
  const today = (state.usage[dayKey()] ||= {});
  for (const d of coveringDomains(state.blockedDomains, host)) {
    // Two windows on the same site count once.
    if (Date.now() - (lastTick[d] || 0) < (TICK_SECONDS - 1) * 1000) continue;
    lastTick[d] = Date.now();
    today[d] = (today[d] || 0) + TICK_SECONDS;
  }
  await chrome.storage.local.set({ usage: dropOldDays(state.usage) });
  if (["limit", "block", "lock"].includes(decide(state, host)?.reason)) await blockOpenTabs();
}

function dropOldDays(usage) {
  const oldest = dayKey(new Date(Date.now() - KEEP_DAYS * 86400000));
  return Object.fromEntries(Object.entries(usage).filter(([day]) => day >= oldest));
}

async function addLog(domain, kind, text = "") {
  const { log = [] } = await chrome.storage.local.get("log");
  const oldest = Date.now() - KEEP_DAYS * 86400000;
  const kept = log.filter((e) => e.t > oldest);
  kept.push({ t: Date.now(), domain, kind, text: text.trim().slice(0, 300) });
  await chrome.storage.local.set({ log: kept });
}

// The block page opened. Several tabs or a reload within a minute count once.
async function logStop({ host }) {
  const domain = decide(await getState(), host)?.domain;
  if (!domain) return;
  const { log = [] } = await chrome.storage.local.get("log");
  const recent = log.some((e) => e.kind === "stop" && e.domain === domain && Date.now() - e.t < 60000);
  if (!recent) await addLog(domain, "stop");
}

// Keeps today's minutes, because the daily limits need them.
async function clearHistory() {
  const { usage } = await getState();
  const today = dayKey();
  await chrome.storage.local.set({ log: [], usage: usage[today] ? { [today]: usage[today] } : {} });
}

// ── Tabs that are already open ─────────────────────────────────────────────
// Sends them to the block page. "Pause" sites are left alone once open.
async function blockOpenTabs() {
  const state = await getState();
  const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
  await Promise.all(
    tabs
      .filter((tab) => {
        const verdict = decide(state, new URL(tab.url).hostname);
        return verdict && verdict.reason !== "pause";
      })
      // The tab may close before the update runs. Ignore that error.
      .map((tab) => chrome.tabs.update(tab.id, { url: blockPageUrl(tab.url) }).catch(() => {}))
  );
}

// The timer ended. Go to the tab used last on another site, or open a new one.
async function leaveSite(message, { tab }) {
  const site = (t) => { try { return normalize(new URL(t.url || t.pendingUrl).hostname); } catch { return ""; } };
  const tabs = await chrome.tabs.query({ windowId: tab.windowId });
  const [last] = tabs
    .filter((t) => t.id !== tab.id && site(t) !== site(tab))
    .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  if (last) await chrome.tabs.update(last.id, { active: true });
  else await chrome.tabs.create({ windowId: tab.windowId });
}

// Chrome only adds timer.js to pages that load later, so add it to the open ones.
async function addTimerToOpenTabs() {
  const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"], discarded: false });
  // Some pages, such as the Chrome Web Store, refuse it. Ignore those.
  await Promise.all(tabs.map((tab) =>
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["timer.js"] }).catch(() => {})));
}

// Chrome can drop alarms on restart, so set them again from storage.
async function restore() {
  const { unlocks } = await getState();
  for (const [d, until] of Object.entries(unlocks)) {
    if (until > Date.now() && until !== FOREVER) await chrome.alarms.create(REBLOCK + d, { when: until });
  }
  await armHours();
  await blockOpenTabs();
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  await blockOpenTabs();
  if (alarm.name === HOURS) await armHours();
});
chrome.runtime.onInstalled.addListener(restore);
chrome.runtime.onInstalled.addListener(addTimerToOpenTabs);
chrome.runtime.onStartup.addListener(restore);

// Covers changes that arrive from another computer through Chrome sync.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  if (changes.schedule) armHours();
  if (changes.blockedDomains || changes.rules || changes.schedule) blockOpenTabs();
});
