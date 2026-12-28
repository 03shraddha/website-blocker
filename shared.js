// shared.js — rules used by the service worker, content script, popup and pages.
//
// Storage (sync follows your Chrome profile, local stays on this computer):
//   sync.blockedDomains  ["x.com", ...]
//   sync.rules           { "x.com": { mode: "block" | "limit" | "pause", minutes } }
//   sync.schedule        { on, days: [0-6, Sunday = 0], from: "09:00", to: "17:00" }
//   local.unlocks        { "x.com": <ms time> }       when each unlock ends, or FOREVER
//   local.openFor        <minutes> or "forever"       your last choice on the block screen
//   local.lockUntil      <ms time>                    when the lock-in ends
//   local.usage          { "2026-12-27": { "x.com": <seconds> } }
//   local.watchMinutes   <minutes>                    your last choice for the timer
//   local.watchTimer     see timer.js
//   local.log            [{ t, domain, kind, text }]  history for the week page

const UNLOCK_MINUTES = 5;   // first choice on the block screen, until you pick another
const MAX_UNLOCK_MINUTES = 600;
const FOREVER = Number.MAX_SAFE_INTEGER; // unlock end time for "until i block it"
const PAUSE_SECONDS  = 10;  // wait before a "pause" site opens
const PAUSE_PASS_MINUTES = 10; // no second pause within this time
const TICK_SECONDS   = 5;   // how often time on a listed site is counted
const MIN_WORDS      = 6;
const KEEP_DAYS      = 30;  // history older than this is deleted
const DEFAULT_LIMIT  = 15;
const DEFAULT_SCHEDULE = { on: false, days: [1, 2, 3, 4, 5], from: "09:00", to: "17:00" };

const normalize  = (h) => h.toLowerCase().replace(/^www\./, "");
const countWords = (text) => (text || "").trim().split(/\s+/).filter(Boolean).length;

// "x.com" covers x.com, www.x.com and pro.x.com, but not netflix.com.
function domainCovers(domain, hostname) {
  const d = normalize(domain);
  const h = normalize(hostname);
  return h === d || h.endsWith("." + d);
}

const coveringDomains = (blockedDomains, hostname) =>
  blockedDomains.filter((d) => domainCovers(d, hostname));

async function getState() {
  const [s, l] = await Promise.all([
    chrome.storage.sync.get(["blockedDomains", "rules", "schedule"]),
    chrome.storage.local.get(["unlocks", "openFor", "lockUntil", "usage"]),
  ]);
  return {
    blockedDomains: s.blockedDomains || [],
    rules:          s.rules || {},
    schedule:       s.schedule || DEFAULT_SCHEDULE,
    unlocks:        l.unlocks || {},
    openFor:        isOpenFor(l.openFor) ? l.openFor : UNLOCK_MINUTES,
    lockUntil:      l.lockUntil || 0,
    usage:          l.usage || {},
  };
}

const isUnlocked = (unlocks, domain) => (unlocks[domain] || 0) > Date.now();
const isForever  = (unlocks, domain) => unlocks[domain] === FOREVER;
const isOpenFor  = (v) => v === "forever" || (Number.isInteger(v) && v >= 1 && v <= MAX_UNLOCK_MINUTES);
const isLocked   = (state) => state.lockUntil > Date.now();

// ── Rules ──────────────────────────────────────────────────────────────────
const STRENGTH = { pause: 1, limit: 2, block: 3 };

function cleanRule(rule) {
  const mode = STRENGTH[rule?.mode] ? rule.mode : "block";
  const minutes = Math.min(600, Math.max(1, Math.round(Number(rule?.minutes)) || DEFAULT_LIMIT));
  return { mode, minutes };
}
const ruleFor = (state, domain) => cleanRule(state.rules[domain]);

function isLooserRule(before, after) {
  if (before.mode !== after.mode) return STRENGTH[after.mode] < STRENGTH[before.mode];
  return after.mode === "limit" && after.minutes > before.minutes;
}

// ── Time spent ─────────────────────────────────────────────────────────────
function dayKey(date = new Date()) {
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
const secondsToday = (state, domain) => state.usage[dayKey()]?.[domain] || 0;

// ── Set hours ──────────────────────────────────────────────────────────────
const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// True while the list applies. A range such as 22:00 to 06:00 runs past midnight
// and belongs to the day it starts on.
function insideHours(schedule, date = new Date()) {
  if (!schedule.on) return true;
  const now  = date.getHours() * 60 + date.getMinutes();
  const from = toMinutes(schedule.from);
  const to   = toMinutes(schedule.to);
  const today     = schedule.days.includes(date.getDay());
  const yesterday = schedule.days.includes((date.getDay() + 6) % 7);
  if (from === to) return (today && now >= from) || (yesterday && now < to);
  if (from < to)   return today && now >= from && now < to;
  return (today && now >= from) || (yesterday && now < to);
}

function nextStart(schedule, after = new Date()) {
  if (!schedule.on) return null;
  const from = toMinutes(schedule.from);
  for (let i = 0; i <= 7; i++) {
    const d = new Date(after.getFullYear(), after.getMonth(), after.getDate() + i, 0, from);
    if (d > after && schedule.days.includes(d.getDay())) return d;
  }
  return null;
}

// True if any minute of the week is covered now but not after the change.
function isLooserSchedule(before, after) {
  for (let m = 0; m < 7 * 24 * 60; m++) {
    const d = new Date(2023, 0, 1, 0, m); // a week that starts on Sunday, with no clock change
    if (insideHours(before, d) && !insideHours(after, d)) return true;
  }
  return false;
}

// ── The decision ───────────────────────────────────────────────────────────
// Returns null if the site may open, or { domain, reason, minutes }.
// reason is "lock", "block", "limit" or "pause". The strictest one wins.
function decide(state, hostname) {
  const covering = coveringDomains(state.blockedDomains, hostname);
  if (covering.length === 0) return null;
  if (isLocked(state)) return { domain: covering[0], reason: "lock" };
  if (!insideHours(state.schedule)) return null;

  let strictest = null;
  for (const domain of covering) {
    if (isUnlocked(state.unlocks, domain)) continue;
    const { mode, minutes } = ruleFor(state, domain);
    if (mode === "limit" && secondsToday(state, domain) < minutes * 60) continue;
    if (!strictest || STRENGTH[mode] > STRENGTH[strictest.reason]) strictest = { domain, reason: mode, minutes };
  }
  return strictest;
}

const blockPageUrl = (url) =>
  chrome.runtime.getURL("blocked.html") + "?url=" + encodeURIComponent(url);

const clockTime = (ms) =>
  new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).toLowerCase();
