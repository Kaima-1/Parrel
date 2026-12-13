"use client";

import { useParams } from "next/navigation";
import PostDetail from "@/features/feed/components/PostDetail";

export default function EditPostPage() {
  const { id } = useParams() as { id: string };
  return <PostDetail id={id} editing />;
}
