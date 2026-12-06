import type { Match } from "@/agents/hamkhayal";
import { SubTabs } from "@/components/sub-tabs";

export function HamkhayalTabs({ matches }: { matches: Match[] }) {
  const requests = matches.filter((m) => m.status === "received").length;
  const connected = matches.filter((m) => m.status === "connected").length;
  return (
    <SubTabs
      label="Hamkhayal sections"
      tabs={[
        { href: "/hamkhayal", label: "Discover" },
        { href: "/hamkhayal/matches", label: "My matches", count: requests || connected, alert: requests > 0 },
        { href: "/hamkhayal/communities", label: "Communities" },
        { href: "/hamkhayal/profile", label: "My profile" },
      ]}
    />
  );
}
