"use client";
import Navbar from "@/components/layout/Navbar";
import { PageHeader } from "@/components/ui/Surface";
import OutfitStudio from "@/features/profile/OutfitStudio";
export default function OutfitsPage() {
  return <div className="ui-page flex flex-col md:flex-row min-h-screen"><Navbar hideTopBar/><main className="flex-1 min-w-0 pb-28 md:pb-10">
    <PageHeader title="Outfit studio" back="/profile"/><div className="ui-wrap !max-w-[1000px] pt-4"><OutfitStudio/></div>
  </main></div>;
}
