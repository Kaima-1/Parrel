"use client";

import { Group, Row, SettingsShell } from "@/components/ui/Surface";
import { USER_D, DOC_D, LOCK_D, PEOPLE_D, REFUND_D, STORE_D } from "@/components/ui/icons";

const I = {
  user: USER_D,
  doc: DOC_D,
  lock: LOCK_D,
  people: PEOPLE_D,
  refund: REFUND_D,
  store: STORE_D,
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
    </SettingsShell>
  );
}
