import { SettingsShell } from "@/components/ui/Surface";
import StructuredMeasurementProfile from "@/features/profile/StructuredMeasurementProfile";

export default function MeasurementsPage() {
  return (
    <SettingsShell title="Measurements & fit" sub="A private profile to help Parrel understand how clothes fit you." back="/profile/edit" wide>
      <StructuredMeasurementProfile />
    </SettingsShell>
  );
}
