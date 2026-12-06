chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type !== "janus-sync") return;
  chrome.storage.sync.get(["janusUrl", "janusToken"]).then(async ({ janusUrl, janusToken }) => {
    if (!janusUrl || !janusToken) return reply({ ok: false, error: "Open the Saathi Sync popup and paste your sync token first." });
    try {
      const res = await fetch(`${janusUrl.replace(/\/$/, "")}/api/portal/ingest`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${janusToken}` },
        body: JSON.stringify(msg.page),
      });
      const json = await res.json();
      reply(res.ok ? { ok: true, ...json } : { ok: false, error: json.error || res.statusText });
    } catch (e) {
      reply({ ok: false, error: String(e) });
    }
  });
  return true;
});
