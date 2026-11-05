"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import CreatePostModal, { CreateMode } from "@/features/feed/components/CreatePostModal";

function CreateContent() {
  const router = useRouter();
  const mode: CreateMode = useSearchParams().get("type") === "thread" ? "thread" : "post";
  return (
    <CreatePostModal
      mode={mode}
      onClose={() => router.back()}
      onCreated={() => { window.dispatchEvent(new Event("stylesphere:post-created")); router.push("/"); }}
    />
  );
}

export default function CreatePage() {
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black">
      <Navbar />
      <Suspense fallback={null}><CreateContent /></Suspense>
    </div>
  );
}
