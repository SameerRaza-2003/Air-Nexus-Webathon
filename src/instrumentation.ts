export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // On slow or IPv6-broken networks Node's happy-eyeballs gives up after 250ms per address,
  // which makes calls to Google time out. Prefer IPv4 and give each attempt longer.
  const dns = await import("node:dns");
  const net = await import("node:net");
  dns.setDefaultResultOrder("ipv4first");
  net.setDefaultAutoSelectFamilyAttemptTimeout(3000);
}
