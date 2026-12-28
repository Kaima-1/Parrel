import { redirect } from "next/navigation";

export default function LegacyMeasurementsRoute() {
  redirect("/profile/measurements");
}
