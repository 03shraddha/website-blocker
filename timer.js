// timer.js — the timer that stays on top of every website.
//
// The popup starts it. The timer is one value in local storage, so every tab
// shows the same countdown, and it survives a reload or the next page:
//   local.watchTimer    { minutes, endsAt }            running
//                       { minutes, left }              paused, with <ms> left
//   local.watchTimerAt  { x, y }                       where you dragged it, 0 to 1
//
// At zero it offers to change tabs. On YouTube it also pauses the video. Other sites
// keep playing, because a video there can be a call.

(() => {
  if (!(document.documentElement instanceof HTMLHtmlElement)) return; // a raw XML or SVG file

  const onYouTube = /(^|\.)youtube\.com$/.test(location.hostname);
  const MINUTE = 60 * 1000;
  const FORGET_AFTER = 60 * MINUTE; // a timer that ended this long ago shows nothing
  const EDGE = 16;                  // smallest gap to the edge of the window
  const FIRST_SPOT = { x: 1, y: 0.09 };

  const CSS = `
    :host { all: initial; }
    :host, * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .timer {
      position: relative; display: flex; align-items: center; gap: 4px; overflow: hidden;
      padding: 8px 12px 8px 26px; border: 1px solid #e8e8e8; border-radius: 999px;
      background: #fff; color: #1a1a1a; box-shadow: 0 2px 12px rgba(0, 0, 0, 0.25);
      font: 500 36px/1.3 Inter, -apple-system, BlinkMacSystemFont, sans-serif;
      cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none;
    }
    .timer.dragging { cursor: grabbing; }
    .fill { position: absolute; inset: 0; background: #bad8ff; transform-origin: left; transition: background 0.2s ease; }
    .timer.last .fill { background: #ffd2ba; }
    .timer.paused .fill { background: #ececec; }
    .time { position: relative; margin-right: 10px; font-variant-numeric: tabular-nums; }
    button { font: inherit; color: inherit; border: 0; cursor: pointer; transition: background 0.16s ease, transform 0.16s cubic-bezier(0.23, 1, 0.32, 1); }
    button:active { transform: scale(0.97); }
    button:focus-visible { outline: 2px solid #1a1a1a; outline-offset: -2px; }
    .icon { position: relative; display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border-radius: 50%; background: transparent; }
    svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .done {
      width: 280px; padding: 18px; border: 1px solid #e8e8e8; border-radius: 18px;
      background: #fff; color: #1a1a1a; box-shadow: 0 4px 24px rgba(0, 0, 0, 0.3);
      font: 400 15px/1.5 Inter, -apple-system, BlinkMacSystemFont, sans-serif;
      transition: opacity 0.2s ease, transform 0.25s cubic-bezier(0.23, 1, 0.32, 1);
    }
    @starting-style { .done { opacity: 0; transform: scale(0.96); } }
    .done p { margin: 0 0 14px; }
    .done strong { display: block; font-size: 18px; font-weight: 600; }
    .done button { padding: 9px 14px; border-radius: 999px; font-size: 14px; }
    .main { width: 100%; background: #ffd2ba; font-weight: 500; }
    .row { display: flex; justify-content: space-between; margin-top: 6px; }
    .row button { background: transparent; color: #5f5f5f; }
    @media (hover: hover) and (pointer: fine) {
      .icon:hover { background: rgba(0, 0, 0, 0.1); }
      .main:hover { background: #ffbf9e; }
      .row button:hover { color: #1a1a1a; background: #f3f3f3; }
    }
    @media (prefers-reduced-motion: reduce) { .done, button { transition-property: opacity, background; } }
  `;

  const ICONS = {
    pause: ["M9 5v14", "M15 5v14"],
    play:  ["M8 5l11 7-11 7z"],
    close: ["M6 6l12 12", "M18 6L6 18"],
  };

  // YouTube refuses HTML strings, so every node is built by hand.
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function setIcon(button, name, label) {
    if (button.dataset.icon === name) return;
    button.dataset.icon = name;
    button.title = label;
    button.setAttribute("aria-label", label);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    for (const d of ICONS[name]) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      svg.append(path);
    }
    button.replaceChildren(svg);
  }

  // ── The overlay ───────────────────────────────────────────────────────────
  // A manual popover sits in the browser's top layer, above a full screen video too.
  const host = el("div");
  host.id = "watch-timer";
  host.popover = "manual";
  host.style.cssText = "position:fixed;inset:auto;margin:0;padding:0;border:0;background:none;overflow:visible;width:auto;height:auto;";
  const root = host.attachShadow({ mode: "open" });

  const pill   = el("div", "timer");
  const fill   = el("span", "fill");
  const time   = el("span", "time");
  const toggle = el("button", "icon");
  const close  = el("button", "icon");
  time.setAttribute("role", "timer");
  setIcon(close, "close", "stop the timer");
  pill.append(fill, time, toggle, close);

  const done    = el("div", "done");
  const message = el("p");
  const title   = el("strong", "", "time's up");
  const detail  = el("span");
  const leave   = el("button", "main", "change tab");
  const row     = el("div", "row");
  const more    = el("button", "", "5 more minutes");
  const stay    = el("button", "", "close");
  done.setAttribute("role", "alert");
  message.append(title, detail);
  row.append(more, stay);
  done.append(message, leave, row);

  root.append(el("style", "", CSS), pill, done);

  // ── State ─────────────────────────────────────────────────────────────────
  let timer = null;
  let ticker = null; // runs only while there is a timer
  let spot = FIRST_SPOT;
  let sawItRun = 0; // endsAt of the countdown this page has shown

  const save = (next) => chrome.storage.local.set({ watchTimer: next });
  const stop = () => chrome.storage.local.remove("watchTimer");
  const start = (minutes) => save({ minutes, endsAt: Date.now() + minutes * MINUTE });

  function clock(ms) {
    const s = Math.ceil(ms / 1000);
    const two = (n) => String(n).padStart(2, "0");
    const h = Math.floor(s / 3600);
    const m = Math.floor(s / 60) % 60;
    return (h ? h + ":" + two(m) : m) + ":" + two(s % 60);
  }

  function place() {
    const roomX = Math.max(0, innerWidth - host.offsetWidth - 2 * EDGE);
    const roomY = Math.max(0, innerHeight - host.offsetHeight - 2 * EDGE);
    host.style.left = EDGE + spot.x * roomX + "px";
    host.style.top = EDGE + spot.y * roomY + "px";
  }

  // Chrome ignores clicks outside the full screen element, so the timer moves into it.
  function show() {
    const full = document.fullscreenElement;
    const home = full && !full.matches("video, iframe") ? full : document.documentElement;
    if (host.parentNode !== home) home.append(host);
    if (!host.matches(":popover-open")) host.showPopover();
  }

  function setTimer(next) {
    timer = next || null;
    clearInterval(ticker);
    if (timer) ticker = setInterval(render, 250);
    render();
  }

  function render() {
    if (!chrome.runtime?.id) { // the extension was reloaded
      clearInterval(ticker);
      host.remove();
      return;
    }
    if (document.hidden && !onYouTube) return; // drawn when you come back to the tab
    const paused = timer?.left !== undefined;
    const left = !timer ? 0 : paused ? timer.left : timer.endsAt - Date.now();
    if (!timer || left < -FORGET_AFTER) {
      if (host.isConnected) host.remove();
      return;
    }

    const over = left <= 0;
    const changed = !host.isConnected || done.hidden === over;
    pill.hidden = over;
    done.hidden = !over;
    if (over) {
      detail.textContent = `your ${timer.minutes} ${timer.minutes === 1 ? "minute is" : "minutes are"} done.`;
      if (sawItRun === timer.endsAt) {
        sawItRun = 0;
        if (onYouTube) document.querySelectorAll("video").forEach((v) => v.pause());
      }
    } else {
      if (!paused) sawItRun = timer.endsAt;
      time.textContent = clock(left);
      fill.style.transform = `scaleX(${Math.min(1, left / (timer.minutes * MINUTE))})`;
      pill.classList.toggle("paused", paused);
      pill.classList.toggle("last", left <= MINUTE);
      setIcon(toggle, paused ? "play" : "pause", paused ? "resume the timer" : "pause the timer");
    }
    show();
    if (changed) place();
  }

  // ── Buttons ───────────────────────────────────────────────────────────────
  toggle.addEventListener("click", () => {
    if (!timer) return;
    if (timer.left !== undefined) save({ minutes: timer.minutes, endsAt: Date.now() + timer.left });
    else save({ minutes: timer.minutes, left: Math.max(1, timer.endsAt - Date.now()) });
  });
  close.addEventListener("click", stop);
  stay.addEventListener("click", stop);
  more.addEventListener("click", () => start(5));
  leave.addEventListener("click", async () => {
    await stop();
    chrome.runtime.sendMessage({ type: "leaveSite" });
  });

  // Keep clicks and keys here, so YouTube's shortcuts don't also act on them,
  // and leave the focus on the video after a mouse click.
  for (const type of ["keydown", "keyup", "keypress", "click", "dblclick", "mousedown", "mouseup", "pointerdown", "pointerup"]) {
    host.addEventListener(type, (e) => e.stopPropagation());
  }
  root.addEventListener("mousedown", (e) => e.preventDefault());

  // ── Drag ──────────────────────────────────────────────────────────────────
  let grab = null;
  pill.addEventListener("pointerdown", (e) => {
    if (grab || e.button !== 0 || e.target.closest("button")) return;
    const box = host.getBoundingClientRect();
    grab = { id: e.pointerId, x: e.clientX - box.left, y: e.clientY - box.top };
    pill.setPointerCapture(e.pointerId);
    pill.classList.add("dragging");
  });
  pill.addEventListener("pointermove", (e) => {
    if (e.pointerId !== grab?.id) return;
    const part = (at, size, room) => Math.min(1, Math.max(0, (at - EDGE) / Math.max(1, room - size - 2 * EDGE)));
    spot = {
      x: part(e.clientX - grab.x, host.offsetWidth, innerWidth),
      y: part(e.clientY - grab.y, host.offsetHeight, innerHeight),
    };
    place();
  });
  const drop = (e) => {
    if (e.pointerId !== grab?.id) return;
    grab = null;
    pill.classList.remove("dragging");
    chrome.storage.local.set({ watchTimerAt: spot });
  };
  pill.addEventListener("pointerup", drop);
  pill.addEventListener("pointercancel", drop);

  // ── Page events ───────────────────────────────────────────────────────────
  addEventListener("resize", () => { if (host.isConnected) place(); });
  document.addEventListener("fullscreenchange", () => {
    if (!host.isConnected) return;
    // Open it again, so it goes above the element that just went full screen.
    if (host.matches(":popover-open")) host.hidePopover();
    show();
    place();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.watchTimerAt && !grab) { spot = changes.watchTimerAt.newValue || FIRST_SPOT; place(); }
    if (changes.watchTimer) setTimer(changes.watchTimer.newValue);
  });
  document.addEventListener("visibilitychange", render);
  chrome.storage.local.get(["watchTimer", "watchTimerAt"]).then((stored) => {
    spot = stored.watchTimerAt || FIRST_SPOT;
    setTimer(stored.watchTimer);
  });
})();
