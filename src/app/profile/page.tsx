"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AppShellSkeleton, ProfileSkeleton } from "@/components/ui/PageSkeletons";
import ProfileView from "@/features/profile/ProfileView";

export default function ProfilePage() {
  const supabase = createClient();
  const router = useRouter();
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login");
      setId(user.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!id) return <AppShellSkeleton topBar={false}><div className="h-full overflow-hidden"><ProfileSkeleton /></div></AppShellSkeleton>;
  return <ProfileView profileId={id} />;
}
