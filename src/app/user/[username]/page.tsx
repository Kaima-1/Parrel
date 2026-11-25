"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import { AppShellSkeleton, ProfileSkeleton } from "@/components/ui/PageSkeletons";
import ProfileView from "@/features/profile/ProfileView";

export default function PublicProfilePage() {
  const params = useParams();
  const username = decodeURIComponent(params.username as string);
  const supabase = createClient();
  const [id, setId] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("profiles").select("id").eq("username", username).maybeSingle();
      if (data?.id) setId(data.id);
      else setMissing(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  if (missing) {
    return (
      <div className="flex flex-col md:flex-row min-h-screen bg-white dark:bg-[#000017] text-gray-900 dark:text-gray-100">
        <Navbar />
        <main className="flex-1 p-10 text-center text-gray-500">User not found.</main>
      </div>
    );
  }
  if (!id) return <AppShellSkeleton topBar={false}><div className="h-full overflow-hidden"><ProfileSkeleton /></div></AppShellSkeleton>;
  return <ProfileView key={id} profileId={id} />;
}
