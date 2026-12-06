(() => {
  if (document.getElementById("janus-sync")) return;
  const btn = document.createElement("button");
  btn.id = "janus-sync";
  btn.type = "button";
  btn.textContent = "Sync this page to Janus";
  document.body.appendChild(btn);

  btn.addEventListener("click", () => {
    btn.disabled = true;
    btn.dataset.state = "busy";
    btn.textContent = "Reading page…";
    const main = document.querySelector("main, .content-wrapper, #content, .container-fluid") || document.body;
    const page = { url: location.href, title: document.title, text: main.innerText.slice(0, 60000) };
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
