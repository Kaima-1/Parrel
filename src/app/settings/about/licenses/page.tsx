"use client";

import { Group, Row, SettingsShell } from "@/components/ui/Surface";

const LIBS: [string, string][] = [
  ["Next.js", "App framework, MIT"], ["React", "Interface library, MIT"], ["Supabase", "Database, sign in and storage, Apache 2.0"],
  ["Tailwind CSS", "Styling, MIT"], ["Recharts", "Charts, MIT"], ["Papa Parse", "CSV reading, MIT"], ["Web Push", "Push alerts, MPL 2.0"], ["AWS SDK for JavaScript", "File storage client, Apache 2.0"],
];
const ICON = "M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4";

export default function Licenses() {
  return (
    <SettingsShell title="Open-source libraries" back="/settings/about">
      <Group title="Parrel is built with">{LIBS.map(([n, d]) => <Row key={n} icon={ICON} label={n} hint={d} plain />)}</Group>
    </SettingsShell>
  );
}
