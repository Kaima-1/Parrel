"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import ProfileView from "@/features/profile/ProfileView";

export default function ProfilePage() {
  const supabase = createClient();
  const router = useRouter();
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push("/login");
      setId(user.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!id) return <div className="min-h-screen bg-gray-50 dark:bg-black" />;
  return <ProfileView profileId={id} />;
}
