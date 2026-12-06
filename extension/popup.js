const url = document.getElementById("url");
const token = document.getElementById("token");
const status = document.getElementById("status");
chrome.storage.sync.get(["janusUrl", "janusToken"]).then((v) => {
  url.value = v.janusUrl || "https://saathi-au.vercel.app";
  token.value = v.janusToken || "";
});
document.getElementById("save").addEventListener("click", async () => {
  await chrome.storage.sync.set({ janusUrl: url.value.trim(), janusToken: token.value.trim() });
  status.textContent = "Saved. Open a portal page to sync.";
});
