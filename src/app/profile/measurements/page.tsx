"use client";
import Navbar from "@/components/layout/Navbar";
import { PageHeader } from "@/components/ui/Surface";
import MeasurementProfile from "@/features/profile/MeasurementProfile";
export default function MeasurementsPage() {
  return <div className="ui-page flex flex-col md:flex-row min-h-screen"><Navbar hideTopBar/><main className="flex-1 min-w-0 pb-28 md:pb-10">
    <PageHeader title="Measurement profile" back="/profile/edit"/><div className="ui-wrap !max-w-[720px] pt-4"><MeasurementProfile/></div>
  </main></div>;
}
