"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "./ui";

type Item = { id: string; title: string; detail: string };

/** Fires a browser notification for each urgent alert once per day. */
export function Notifier({ items }: { items: Item[] }) {
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);

  useEffect(() => {
    if (perm !== "granted") return;
    const day = new Date().toISOString().slice(0, 10);
    const seen = new Set<string>(JSON.parse(localStorage.getItem(`janus-notified-${day}`) ?? "[]"));
    for (const it of items) {
      if (seen.has(it.id)) continue;
      new Notification(it.title, { body: it.detail, tag: it.id });
      seen.add(it.id);
    }
    localStorage.setItem(`janus-notified-${day}`, JSON.stringify([...seen]));
  }, [perm, items]);

  if (perm === "granted" || perm === "unsupported") return null;
  return (
    <Button
      variant="secondary"
      onClick={async () => setPerm(await Notification.requestPermission())}
      disabled={perm === "denied"}
      title={perm === "denied" ? "Notifications are blocked in your browser settings" : undefined}
    >
      <BellRing size={15} aria-hidden /> {perm === "denied" ? "Notifications blocked" : "Turn on alerts"}
    </Button>
  );
}
