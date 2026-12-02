"use client";

import { Group, Row, SettingsShell } from "@/components/ui/Surface";

const I = {
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  doc: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  lock: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z",
  people: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
  refund: "M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6",
  store: "M3 9l1.5-5h15L21 9M3 9v10a1 1 0 001 1h16a1 1 0 001-1V9M3 9h18M9 20v-6h6v6",
  code: "M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4",
};

/** All policies and account information in one place */
export default function AboutPage() {
  return (
    <SettingsShell title="About" back="/settings">
      <Group title="Your profile">
        <Row icon={I.user} label="About your profile" hint="Date joined and account type" href="/settings/about/profile" />
      </Group>
      <Group title="Policies">
        <Row icon={I.lock} label="Privacy policy" href="/privacy" />
        <Row icon={I.doc} label="Terms of service" href="/terms" />
        <Row icon={I.people} label="Community guidelines" href="/guidelines" />
        <Row icon={I.refund} label="Refund policy" href="/refund-policy" />
        <Row icon={I.store} label="Seller policy" href="/seller-policy" />
      </Group>
      <Group title="Software">
        <Row icon={I.code} label="Open-source libraries" hint="What Parrel is built with" href="/settings/about/licenses" />
      </Group>
    </SettingsShell>
  );
}
