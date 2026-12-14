import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { serviceClient, serviceConfigured } from "@/lib/server/service";
import { stripAttachment } from "@/lib/chatAttachments";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Deletes or hides a single attachment from a chat message for the current user or for everyone. */
export async function POST(req: Request) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const body = await req.json().catch(() => null);
  const messageId = typeof body?.messageId === "string" ? body.messageId.trim() : "";
  const url = typeof body?.url === "string" ? body.url : "";
  const scope = body?.scope;

  if (!UUID_RE.test(messageId) || !url || url.length > 2048 || (scope !== "me" && scope !== "everyone")) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const db = serviceConfigured() ? serviceClient() : supabase;

  const { data: msg, error: msgErr } = await db
    .from("messages")
    .select("id, conversation_id, sender_id, content, attachments")
    .eq("id", messageId)
    .maybeSingle();

  if (msgErr) {
    console.error("[chat/attachment] lookup failed:", msgErr);
    return NextResponse.json({ error: "Could not delete item." }, { status: 500 });
  }
  if (!msg) {
    return NextResponse.json({ error: "Message not found." }, { status: 404 });
  }

  const { data: conv, error: convErr } = await db
    .from("conversations")
    .select("id, user1_id, user2_id")
    .eq("id", msg.conversation_id)
    .maybeSingle();

  if (convErr) {
    console.error("[chat/attachment] conversation lookup failed:", convErr);
    return NextResponse.json({ error: "Could not delete item." }, { status: 500 });
  }
  if (!conv || (conv.user1_id !== user.id && conv.user2_id !== user.id)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  if (scope === "me") {
    const { error: hideErr } = await db
      .from("hidden_attachments")
      .upsert({ user_id: user.id, message_id: messageId, url }, { onConflict: "user_id,message_id,url" });
    if (hideErr) {
      console.error("[chat/attachment] hidden_attachments upsert failed:", hideErr);
      return NextResponse.json({ error: "Could not delete item." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, scope: "me" });
  }

  if (msg.sender_id !== user.id) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const { attachments: left, deleteMessage } = stripAttachment(msg.attachments, msg.content, url);

  if (deleteMessage) {
    const { error: delErr } = await db
      .from("messages")
      .delete()
      .eq("id", messageId)
      .eq("sender_id", user.id);
    if (delErr) {
      console.error("[chat/attachment] message delete failed:", delErr);
      return NextResponse.json({ error: "Could not delete item." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, scope: "everyone", deletedMessage: true, attachments: [] });
  }

  const { data: updated, error: updErr } = await db
    .from("messages")
    .update({ attachments: left })
    .eq("id", messageId)
    .eq("sender_id", user.id)
    .select("id, attachments")
    .maybeSingle();

  if (updErr || !updated) {
    console.error("[chat/attachment] message update failed:", updErr);
    return NextResponse.json({ error: "Could not delete item." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    scope: "everyone",
    deletedMessage: false,
    attachments: updated.attachments ?? left,
  });
}
