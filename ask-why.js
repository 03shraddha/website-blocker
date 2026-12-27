// ask-why.js — small form that asks for the words before a change that makes
// a site easier to open. Resolves to the text, or null if you keep things as they are.

function askWhy(container) {
  document.querySelector(".why")?.dispatchEvent(new Event("cancel"));

  return new Promise((resolve) => {
    const form = document.createElement("form");
    form.className = "why";
    form.innerHTML = `
      <label for="why-text">what should you be doing right now?</label>
      <textarea id="why-text" rows="2"></textarea>
      <div class="row">
        <button type="button" class="text-btn">keep it as it is</button>
        <button class="main-btn small-btn" disabled>at least ${MIN_WORDS} words</button>
      </div>`;
    const text = form.querySelector("textarea");
    const save = form.querySelector(".main-btn");
    const done = (value) => { form.remove(); resolve(value); };

    text.addEventListener("input", () => {
      const enough = countWords(text.value) >= MIN_WORDS;
      save.disabled = !enough;
      save.textContent = enough ? "change it" : `${countWords(text.value)} of ${MIN_WORDS} words`;
    });
    form.querySelector(".text-btn").addEventListener("click", () => done(null));
    form.addEventListener("cancel", () => done(null));
    form.addEventListener("submit", (e) => { e.preventDefault(); done(text.value); });
    container.appendChild(form);
    text.focus();
  });
}

async function send(message) {
  const res = await chrome.runtime.sendMessage(message);
  if (!res?.success) throw new Error(res?.error || "no answer from the extension");
}

function showStatus(el, msg, isError = false) {
  el.textContent = msg;
  el.classList.toggle("error", isError);
}
