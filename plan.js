// plan.js — the "plan" tab of the popup: lock-in and set hours

(async function () {
  const $ = (id) => document.getElementById(id);
  const DAYS = [["mon", 1], ["tue", 2], ["wed", 3], ["thu", 4], ["fri", 5], ["sat", 6], ["sun", 0]];
  const LENGTHS = { 25: "25 min", 60: "1 hour", 120: "2 hours" };
  let sure = false;

  $("days").replaceChildren(...DAYS.map(([name, n]) => {
    const label = document.createElement("label");
    label.innerHTML = `<input type="checkbox" value="${n}" aria-label="${name}" /><span>${name[0]}</span>`;
    return label;
  }));
  const dayBoxes = [...$("days").querySelectorAll("input")];

  // ── Lock in ───────────────────────────────────────────────────────────────
  const lockMinutes = () => Number(document.querySelector('[name="lock"]:checked').value);

  function labelLock() {
    $("lock-btn").textContent = sure ? "yes, there's no way out early" : `lock in for ${LENGTHS[lockMinutes()]}`;
  }
  document.querySelectorAll('[name="lock"]').forEach((r) => r.addEventListener("change", () => { sure = false; labelLock(); }));

  $("lock-btn").addEventListener("click", async () => {
    if (!sure) { sure = true; labelLock(); return; }
    sure = false;
    try { await send({ type: "startLock", minutes: lockMinutes() }); showStatus($("lock-status"), ""); }
    catch (e) { showStatus($("lock-status"), e.message, true); }
    await changed();
  });

  // ── Set hours ─────────────────────────────────────────────────────────────
  async function saveHours(schedule) {
    const status = $("hours-status");
    try {
      const before = (await getState()).schedule;
      const text = isLooserSchedule(before, schedule) ? await askWhy($("hours-status").parentElement) : "";
      if (text !== null) {
        await send({ type: "setSchedule", schedule, text });
        showStatus(status, schedule.on ? "saved. your list is open outside these hours" : "off. your list applies all day");
      }
    } catch (e) { showStatus(status, e.message, true); }
    await changed();
  }

  $("hours-on").addEventListener("change", async () => {
    const { schedule } = await getState();
    if ($("hours-on").checked) $("hours-form").hidden = false;
    else if (schedule.on) await saveHours({ ...schedule, on: false });
    else $("hours-form").hidden = true;
  });

  $("hours-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const days = dayBoxes.filter((b) => b.checked).map((b) => Number(b.value));
    if (days.length === 0) return showStatus($("hours-status"), "pick at least one day", true);
    saveHours({ on: true, days, from: $("from").value, to: $("to").value });
  });

  // ── Render ────────────────────────────────────────────────────────────────
  async function render() {
    const state = await getState();
    const locked = isLocked(state);
    $("lock-setup").hidden = locked;
    $("lock-on").hidden = !locked;
    $("lock-until").textContent = clockTime(state.lockUntil);
    labelLock();

    const { on, days, from, to } = state.schedule;
    $("hours-on").checked = on;
    $("hours-form").hidden = !on;
    dayBoxes.forEach((b) => { b.checked = days.includes(Number(b.value)); });
    $("from").value = from;
    $("to").value = to;
    [$("hours-on"), $("hours-save"), $("from"), $("to"), ...dayBoxes].forEach((x) => { x.disabled = locked; });
  }

  async function changed() {
    await render();
    document.dispatchEvent(new Event("plan-changed"));
  }
  await render();
})();
