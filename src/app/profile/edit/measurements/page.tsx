import { SettingsShell } from "@/components/ui/Surface";
import MeasurementProfile from "@/features/profile/MeasurementProfile";

export default function MeasurementProfilePage() {
  return (
    <SettingsShell title="Measurement profile" sub="Private body measurements for Parrel Fit" back="/profile/edit" wide>
      <MeasurementProfile />
    </SettingsShell>
  );
}
