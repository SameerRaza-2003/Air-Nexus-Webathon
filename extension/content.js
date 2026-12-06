(() => {
  if (document.getElementById("janus-sync")) return;

  const JOB_KEY = "janusJob";
  const JOB_MAX_AGE = 5 * 60 * 1000;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

  /* ---------- Reading the page ---------- */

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

  const topTables = () => [...document.querySelectorAll("table")].filter((t) => !t.parentElement.closest("table"));

  /** Rows of a table as "a | b | c" lines. textContent, so collapsed sections are included. */
  function tableRows(table) {
    return [...table.querySelectorAll("tr")]
      .map((tr) => [...tr.querySelectorAll("th, td")].map((c) => clean(c.textContent)).join(" | "))
      .filter((r) => r.replace(/[|\s]/g, ""));
  }

  /** Tables first, then selected dropdown values, then the visible page text. */
  function pageText() {
    const tables = topTables()
      .map((t, i) => {
        const rows = tableRows(t);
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

  /* ---------- Course picker (pages that show one course at a time) ---------- */

  const isPlaceholder = (o) => !o.value || o.value === "0" || o.value === "-1" || /^\s*-*\s*select/i.test(o.textContent);

  /** The dropdown that chooses a course: the select whose options look most like course names. */
  function courseSelect() {
    let best = null;
    let bestScore = 1;
    for (const s of document.querySelectorAll("select")) {
      const real = [...s.options].filter((o) => !isPlaceholder(o));
      const label = clean(s.labels?.[0]?.textContent) + " " + (s.id || "") + " " + (s.name || "") + " " + clean(s.previousElementSibling?.textContent);
      const courseLike = real.filter((o) => /-\d{2,}\s*$|[A-Z]{2,4}-?\d{3}/.test(o.textContent)).length;
      const score = courseLike + (/course|subject/i.test(label) ? real.length : 0);
      if (real.length >= 2 && score > bestScore) {
        best = s;
        bestScore = score;
      }
    }
    return best;
  }

  /** The table that holds the marks for the selected course. */
  function marksTable() {
    const tables = topTables();
    return (
      tables.find((t) => /obtained|marks|examination|assessment/i.test(t.querySelector("tr")?.textContent || "")) ||
      tables.sort((a, b) => b.querySelectorAll("tr").length - a.querySelectorAll("tr").length)[0] ||
      null
    );
  }

  /** Header lines (name, class, session) so the server knows whose marks these are. */
  function pageHeader() {
    const table = marksTable();
    const caption = table ? labelFor(table) : "";
    return [document.title, caption].filter(Boolean).join("\n");
  }

  function choose(select, value) {
    select.value = value;
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /**
   * Waits for the marks table to be redrawn after a course is chosen.
   * Returns once the table has changed and the page has been quiet for a moment,
   * or after a few seconds if nothing changed (e.g. a course with no marks yet).
   */
  function waitForTable() {
    return new Promise((resolve) => {
      const start = Date.now();
      let tableTouched = false;
      let lastTouch = 0;
      const obs = new MutationObserver((muts) => {
        for (const m of muts) {
          if (m.target.closest?.("#janus-sync")) continue;
          const inTable = m.target.closest?.("table") || [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeName === "TABLE" || n.nodeName === "TR" || n.nodeName === "TBODY" || n.querySelector?.("table, tr"));
          if (inTable) {
            tableTouched = true;
            lastTouch = Date.now();
          }
        }
      });
      obs.observe(document.body, { childList: true, subtree: true, characterData: true });
      const tick = setInterval(() => {
        const now = Date.now();
        const settled = tableTouched && now - lastTouch > 600;
        const nothingCame = !tableTouched && now - start > 5000;
        if (settled || nothingCame || now - start > 15000) {
          clearInterval(tick);
          obs.disconnect();
          resolve();
        }
      }, 150);
    });
  }

  /**
   * Paged tables (DataTables "Show 10 entries") only keep one page in the DOM.
   * Switch them to the largest page size so every row is read.
   */
  async function showAllRows() {
    const lengths = [...document.querySelectorAll(".dataTables_length select, .dt-length select, select[name$=\"_length\"]")];
    let changed = false;
    for (const sel of lengths) {
      const opts = [...sel.options];
      const all = opts.find((o) => o.value === "-1") || opts.sort((a, b) => Number(b.value) - Number(a.value))[0];
      if (all && sel.value !== all.value) {
        choose(sel, all.value);
        changed = true;
      }
    }
    if (changed) await sleep(800);
  }

  /* ---------- Job state (survives a page reload if the portal posts back on select) ---------- */

  const loadJob = async () => {
    const { [JOB_KEY]: job } = await chrome.storage.local.get(JOB_KEY);
    if (!job || Date.now() - job.startedAt > JOB_MAX_AGE || job.path !== location.pathname) return null;
    return job;
  };
  const saveJob = (job) => chrome.storage.local.set({ [JOB_KEY]: job });
  const clearJob = () => chrome.storage.local.remove(JOB_KEY);

  /* ---------- Button ---------- */

  const btn = document.createElement("button");
  btn.id = "janus-sync";
  btn.type = "button";
  document.body.appendChild(btn);

  function idleLabel() {
    const sel = courseSelect();
    const n = sel ? [...sel.options].filter((o) => !isPlaceholder(o)).length : 0;
    return n ? `Sync all ${n} courses to Saathi` : "Sync this page to Saathi";
  }

  function setState(state, text) {
    btn.dataset.state = state;
    btn.textContent = text;
    if (state === "ok" || state === "error") {
      setTimeout(() => {
        btn.dataset.state = "";
        btn.textContent = idleLabel();
      }, 6000);
    }
  }

  function send(page) {
    return new Promise((resolve) => chrome.runtime.sendMessage({ type: "janus-sync", page }, resolve));
  }

  async function finish(job) {
    await clearJob();
    setState("busy", "Sending to Saathi…");
    const text = [
      job.header,
      `This report shows one course at a time. Below are the marks for each of the ${job.results.length} courses, read one by one.`,
      ...job.results.map((r) => `## Course: ${r.label}\n${r.rows.length ? r.rows.join("\n") : "(no marks entered yet)"}`),
    ].join("\n\n");
    const res = await send({ url: location.href, title: document.title, text: text.slice(0, 60000) });
    const withMarks = job.results.filter((r) => r.rows.length > 1).length;
    if (res?.ok) setState("ok", `Synced ${res.updated} courses · ${withMarks} with marks`);
    else setState("error", res?.error || "Sync failed");
  }

  /** Records the course currently on screen, then moves to the next one (or finishes). */
  async function step(job) {
    const select = courseSelect();
    if (!select) {
      await clearJob();
      return setState("error", "Lost the course list. Reload and try again.");
    }
    while (job.i < job.options.length) {
      if (job.cancelled) {
        await clearJob();
        return setState("error", "Stopped.");
      }
      const opt = job.options[job.i];
      setState("busy", `Reading ${job.i + 1} of ${job.options.length}: ${opt.label.slice(0, 40)}…  (click to stop)`);

      if (job.pending && select.value === opt.value) {
        // We came back from a reload caused by choosing this course; its marks are on screen.
        await sleep(400);
      } else if (job.pending && (job.tries || 0) >= 2) {
        // The page keeps resetting the picker for this course; skip it rather than loop.
        job.results.push({ label: opt.label, rows: [] });
        job.i++;
        job.pending = false;
        job.tries = 0;
        await saveJob(job);
        continue;
      } else {
        job.tries = job.pending ? (job.tries || 0) + 1 : 0;
        job.pending = true;
        await saveJob(job);
        const waiting = waitForTable();
        choose(select, opt.value);
        await waiting; // if the portal reloads the page instead, this script restarts and resumes from storage
      }

      const table = marksTable();
      job.results.push({ label: opt.label, rows: table ? tableRows(table) : [] });
      job.i++;
      job.pending = false;
      const latest = await loadJob();
      if (latest?.cancelled) job.cancelled = true;
      await saveJob(job);
    }
    await finish(job);
  }

  btn.addEventListener("click", async () => {
    const running = await loadJob();
    if (running) {
      await saveJob({ ...running, cancelled: true });
      return setState("busy", "Stopping…");
    }

    const select = courseSelect();
    if (select) {
      const options = [...select.options].filter((o) => !isPlaceholder(o)).map((o) => ({ value: o.value, label: clean(o.textContent) }));
      const job = { path: location.pathname, startedAt: Date.now(), header: pageHeader(), options, results: [], i: 0, pending: false };
      await saveJob(job);
      return step(job);
    }

    setState("busy", "Reading page…");
    await showAllRows();
    const res = await send({ url: location.href, title: document.title, text: pageText().slice(0, 60000) });
    const noun = res?.kind === "grades" ? "semester" : "course";
    if (res?.ok) setState("ok", `Synced ${res.updated} ${noun}${res.updated === 1 ? "" : "s"} (${res.kind})`);
    else setState("error", res?.error || "Sync failed");
  });

  // Resume a run that a page reload interrupted.
  loadJob().then((job) => {
    if (job && !job.cancelled) step(job);
    else {
      if (job) clearJob();
      btn.textContent = idleLabel();
    }
  });
})();
