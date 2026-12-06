(() => {
  if (document.getElementById("janus-sync")) return;

  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

  /** Nearest short text above a table (usually the course heading), so marks stay tied to their course. */
  function labelFor(table) {
    for (let el = table; el && el !== document.body; el = el.parentElement) {
      let sib = el.previousElementSibling;
      for (let i = 0; sib && i < 3; i++, sib = sib.previousElementSibling) {
        const t = clean(sib.textContent);
        if (t && t.length < 160 && !sib.querySelector("table, select, ul, ol")) return t;
      }
    }
    return "";
  }

  /**
   * Tables first (read with textContent, so collapsed accordions and inactive tabs are included),
   * then the visible page text for anything that is not in a table.
   */
  function pageText() {
    const tables = [...document.querySelectorAll("table")]
      .filter((t) => !t.closest("#janus-sync") && !t.parentElement.closest("table"))
      .map((t, i) => {
        const rows = [...t.querySelectorAll("tr")]
          .map((tr) => [...tr.querySelectorAll("th, td")].map((c) => clean(c.textContent)).join(" | "))
          .filter((r) => r.replace(/[|\s]/g, ""));
        if (!rows.length) return "";
        const caption = clean(t.caption?.textContent) || labelFor(t);
        return `### Table ${i + 1}${caption ? ` — ${caption}` : ""}\n${rows.join("\n")}`;
      })
      .filter(Boolean);
    const selected = [...document.querySelectorAll("select")]
      .map((s) => s.selectedOptions[0] && `${clean(s.labels?.[0]?.textContent) || s.name || "Selected"}: ${clean(s.selectedOptions[0].textContent)}`)
      .filter(Boolean);
    return [
      selected.length ? `## Selected on the page\n${selected.join("\n")}` : "",
      tables.length ? `## Tables\n${tables.join("\n\n")}` : "",
      `## Page text\n${document.body.innerText}`,
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  const btn = document.createElement("button");
  btn.id = "janus-sync";
  btn.type = "button";
  btn.textContent = "Sync this page to Janus";
  document.body.appendChild(btn);

  btn.addEventListener("click", () => {
    btn.disabled = true;
    btn.dataset.state = "busy";
    btn.textContent = "Reading page…";
    const page = { url: location.href, title: document.title, text: pageText().slice(0, 60000) };
    chrome.runtime.sendMessage({ type: "janus-sync", page }, (res) => {
      btn.disabled = false;
      if (res?.ok) {
        btn.dataset.state = "ok";
        btn.textContent = `Synced ${res.updated} course${res.updated === 1 ? "" : "s"} (${res.kind})`;
      } else {
        btn.dataset.state = "error";
        btn.textContent = res?.error || "Sync failed";
      }
      setTimeout(() => {
        btn.dataset.state = "";
        btn.textContent = "Sync this page to Janus";
      }, 5000);
    });
  });
})();
