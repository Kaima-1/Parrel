"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";

function ChatContent() {
  const [user, setUser] = useState<any>(null);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [conversation, setConversation] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [mounted, setMounted] = useState(false); 
  const [lastMessages, setLastMessages] = useState<Record<string, any>>({});
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const sellerId = searchParams.get("sellerId");
  
  const supabase = createClient();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push("/login");
      setUser(user);

      const { data: profilesData } = await supabase.from("profiles").select("*").neq("id", user.id);
      if (profilesData) {
        setProfiles(profilesData);
        fetchLastMessages(user.id, profilesData);
      }

      if (sellerId && profilesData) {
        const targetUser = profilesData.find(p => p.id === sellerId);
        if (targetUser) startConversation(targetUser, user);
      }
    };
    init();
  }, [router, supabase, sellerId]);

  const fetchLastMessages = async (currentUserId: string, allProfiles: any[]) => {
    const { data: convs } = await supabase.from("conversations").select("id, user1_id, user2_id").or(`user1_id.eq.${currentUserId},user2_id.eq.${currentUserId}`);
    if (!convs) return;

    const lastMsgs: Record<string, any> = {};
    for (const conv of convs) {
      const otherUserId = conv.user1_id === currentUserId ? conv.user2_id : conv.user1_id;
      const { data: msgs } = await supabase.from("messages").select("*").eq("conversation_id", conv.id).order("created_at", { ascending: false }).limit(1);
      if (msgs && msgs.length > 0) lastMsgs[otherUserId] = msgs[0];
    }
    setLastMessages(lastMsgs);
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!conversation) return;
    const channel = supabase.channel(`chat_room_${conversation.id}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversation.id}` }, (payload) => {
      setMessages((prev) => {
        if (prev.find(m => m.id === payload.new.id)) return prev;
        return [...prev, payload.new];
      });
    }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [conversation, supabase]);

  const startConversation = async (otherUser: any, currentUser: any) => {
    setSelectedUser(otherUser);
    const uId = currentUser ? currentUser.id : user.id;
    const { data: existing } = await supabase.from("conversations").select("*").or(`and(user1_id.eq.${uId},user2_id.eq.${otherUser.id}),and(user1_id.eq.${otherUser.id},user2_id.eq.${uId})`).single();
    
    let convId = existing?.id;
    if (!convId) {
      const { data: newConv } = await supabase.from("conversations").insert({ user1_id: uId, user2_id: otherUser.id }).select().single();
      convId = newConv?.id;
    }
    if (convId) {
      setConversation({ id: convId });
      const { data: msgs } = await supabase.from("messages").select("*").eq("conversation_id", convId).order("created_at", { ascending: true });
      if (msgs) setMessages(msgs);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !conversation) return;
    const content = newMessage.trim();
    setNewMessage("");
    const tempId = crypto.randomUUID(); 
    const tempMessage = { id: tempId, conversation_id: conversation.id, sender_id: user.id, content: content, created_at: new Date().toISOString() };
    setMessages((prev) => [...prev, tempMessage]);
    setLastMessages(prev => ({ ...prev, [selectedUser.id]: tempMessage }));
    await supabase.from("messages").insert({ id: tempId, conversation_id: conversation.id, sender_id: user.id, content: content });
  };

  if (!mounted || !user) return null;

  return (
    <div className="flex flex-col md:flex-row h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors pb-16 md:pb-0">
      <Navbar />
      <div className="flex-1 flex overflow-hidden w-full h-[calc(100vh-60px)] md:h-screen">
        
        {/* Chat List Sidebar */}
        <div className={`w-full md:w-80 lg:w-96 bg-white dark:bg-black border-r border-gray-200 dark:border-gray-800 flex-col transition-colors ${selectedUser ? 'hidden md:flex' : 'flex'}`}>
          <div className="p-4 border-b border-gray-200 dark:border-gray-800 sticky top-0 bg-white/80 dark:bg-black/80 backdrop-blur-md z-10 flex items-center justify-between">
            <h2 className="text-xl font-bold">Messages</h2>
          </div>
          <div className="flex-1 overflow-y-auto">
            {profiles.map((profile) => {
              const lastMsg = lastMessages[profile.id];
              return (
                <button key={profile.id} onClick={() => startConversation(profile, user)} className={`w-full text-left p-4 flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-[#16181C] transition-colors border-b border-gray-100 dark:border-gray-800/50 ${selectedUser?.id === profile.id ? 'bg-gray-50 dark:bg-[#16181C]' : ''}`}>
                  <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 flex items-center justify-center font-bold text-gray-500 dark:text-gray-300 uppercase shrink-0">
                    {profile.username?.charAt(0) || "U"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate text-gray-900 dark:text-white">{profile.display_name}</p>
                    <p className={`text-sm truncate ${lastMsg ? 'text-gray-500 dark:text-gray-400' : 'text-gray-400 dark:text-gray-600 italic'}`}>
                      {lastMsg ? (lastMsg.sender_id === user.id ? `You: ${lastMsg.content}` : lastMsg.content) : "Start a conversation"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chat Room Area */}
        <div className={`flex-1 flex-col bg-white dark:bg-black ${selectedUser ? 'flex' : 'hidden md:flex'}`}>
          {selectedUser ? (
            <>
              <div className="p-4 bg-white/80 dark:bg-black/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 flex items-center shadow-sm z-10 sticky top-0">
                <button onClick={() => setSelectedUser(null)} className="md:hidden mr-3 text-gray-600 dark:text-gray-300 font-bold p-2">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                </button>
                <Link href={`/user/${selectedUser.username}`} className="flex items-center gap-3 hover:opacity-80 transition-opacity">
                  <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center font-bold text-gray-500 dark:text-gray-300 uppercase text-sm">
                    {selectedUser.username?.charAt(0) || "U"}
                  </div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white">{selectedUser.display_name}</h3>
                </Link>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 pb-4">
                {messages.map((msg) => {
                  const isMe = msg.sender_id === user.id;
                  return (
                    <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] md:max-w-[70%] p-3 text-sm md:text-base ${isMe ? 'bg-blue-600 text-white rounded-2xl rounded-br-sm' : 'bg-gray-100 dark:bg-[#26272B] text-gray-900 dark:text-gray-100 border border-transparent dark:border-gray-800 rounded-2xl rounded-bl-sm'}`}>
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <div className="p-4 bg-white dark:bg-black border-t border-gray-200 dark:border-gray-800 pb-safe mb-16 md:mb-0">
                <form onSubmit={sendMessage} className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Message..."
                    className="flex-1 bg-gray-100 dark:bg-[#16181C] text-gray-900 dark:text-white border-none rounded-full px-5 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors placeholder-gray-500 dark:placeholder-gray-400"
                  />
                  <button type="submit" disabled={!newMessage.trim()} className="bg-blue-600 text-white p-3 rounded-full font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors">
                    <svg className="w-5 h-5 translate-x-[1px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-500 dark:text-gray-400">
              Select a message to start chatting
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<div className="p-8">Loading chat...</div>}>
      <ChatContent />
    </Suspense>
  );
}