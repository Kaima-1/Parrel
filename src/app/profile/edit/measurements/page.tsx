import { SettingsShell } from "@/components/ui/Surface";
import AvatarStudio from "@/features/profile/AvatarStudio";

export default function MeasurementProfilePage() {
  return (
    <SettingsShell title="Avatar" sub="Private body measurements for Parrel Fit" back="/profile/edit" wide>
      <AvatarStudio />
    </SettingsShell>
  );
}
