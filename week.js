// week.js — the look-back page. Reads the history that background.js keeps.

(async function () {
  const $ = (id) => document.getElementById(id);
  const DID = { open: "opened", remove: "removed", change: "changed" };
  const times = (n) => (n === 1 ? "1 time" : `${n} times`);

  function spent(seconds) {
    if (seconds > 0 && seconds < 60) return "under 1 min";
    const m = Math.floor(seconds / 60);
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
  }

  async function render() {
    const { log = [], usage = {} } = await chrome.storage.local.get(["log", "usage"]);
    const { blockedDomains } = await getState();
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const week = log.filter((e) => e.t >= start.getTime());

    const sites = {};
    const site = (d) => (sites[d] ||= { stop: 0, open: 0, seconds: 0 });
    blockedDomains.forEach(site);
    for (const e of week) if (e.kind === "stop" || e.kind === "open") site(e.domain)[e.kind] += 1;
    for (const [day, byDomain] of Object.entries(usage)) {
      if (day < dayKey(start)) continue;
      for (const [d, s] of Object.entries(byDomain)) site(d).seconds += s;
    }

    const rows = Object.entries(sites).sort(([, a], [, b]) => b.seconds - a.seconds || b.stop - a.stop);
    $("sites").hidden = rows.length === 0;
    $("no-sites").hidden = rows.length > 0;
    $("sites").tBodies[0].replaceChildren(...rows.map(([d, s]) => {
      const tr = document.createElement("tr");
      for (const text of [d, times(s.stop), times(s.open), spent(s.seconds)]) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.appendChild(td);
      }
      return tr;
    }));

    const words = week.filter((e) => e.text).reverse();
    $("no-words").hidden = words.length > 0;
    $("words").replaceChildren(...words.map((e) => {
      const li = document.createElement("li");
      const time = document.createElement("time");
      time.textContent = `${new Date(e.t).toLocaleDateString([], { weekday: "short" }).toLowerCase()}, ${clockTime(e.t)}`;
      const body = document.createElement("div");
      const mark = document.createElement("span");
      mark.className = `mark ${e.kind === "open" ? "yellow" : "lavender"}`;
      mark.textContent = `${DID[e.kind]} ${e.domain}`;
      const p = document.createElement("p");
      p.textContent = e.text;
      body.append(mark, p);
      li.append(time, body);
      return li;
    }));
  }

  let sure = false;
  $("clear").addEventListener("click", async () => {
    if (!sure) { sure = true; $("clear").textContent = "delete it all? click again"; return; }
    sure = false;
    await chrome.runtime.sendMessage({ type: "clearHistory" });
    $("clear").textContent = "cleared";
    await render();
  });

  await render();
})();
