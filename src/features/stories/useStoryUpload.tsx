"use client";

import { useState, type ChangeEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { uploadMedia } from "@/lib/social";
import PostMediaEditor from "@/features/feed/components/PostMediaEditor";
import VideoEditor from "@/features/media/VideoEditor";

interface Options {
  userId: string | null | undefined;
  onStart?: () => void;
  onPosted?: () => void | Promise<void>;
  onError: (err: unknown) => void;
}

/** Picks a photo or video for a story, opens the full-screen editor, then uploads the edited file and adds the story. */
export function useStoryUpload({ userId, onStart, onPosted, onError }: Options) {
  const [uploading, setUploading] = useState(false);
  const [edit, setEdit] = useState<{ file: File; video: boolean } | null>(null);

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) setEdit({ file, video: file.type.startsWith("video/") });
  };

  const upload = async (file: File) => {
    if (!userId) return;
    onStart?.();
    setUploading(true);
    try {
      const supabase = createClient();
      const url = await uploadMedia(supabase, userId, file, "story");
      const { error } = await supabase.from("stories").insert({ user_id: userId, media_url: url });
      if (error) throw error;
      await onPosted?.();
    } catch (err) {
      onError(err);
    } finally {
      setUploading(false);
    }
  };

  const editor = edit ? (
    edit.video ? (
      <VideoEditor
        file={edit.file}
        fileName={edit.file.name}
        doneLabel="Post"
        onCancel={() => setEdit(null)}
        onDone={(f) => { setEdit(null); void upload(f); }}
      />
    ) : (
      <PostMediaEditor
        file={edit.file}
        doneLabel="Post"
        onCancel={() => setEdit(null)}
        onDone={(f) => { setEdit(null); void upload(f); }}
      />
    )
  ) : null;

  return { uploading, pick, editor };
}
