"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { createClient } from "../../../utils/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "../../components/Navbar";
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
      if (!user) {
        router.push("/login");
        return;
      }
      setUser(user);

      // Fetch all profiles (except me)
      const { data: profilesData } = await supabase.from("profiles").select("*").neq("id", user.id);
      if (profilesData) {
        setProfiles(profilesData);
        fetchLastMessages(user.id, profilesData);
      }

      if (sellerId && profilesData) {
        const targetUser = profilesData.find(p => p.id === sellerId);
        if (targetUser) {
          startConversation(targetUser, user);
        }
      }
    };
    init();
  }, [router, supabase, sellerId]);

  const fetchLastMessages = async (currentUserId: string, allProfiles: any[]) => {
    // 1. Get all conversations for current user
    const { data: convs } = await supabase
      .from("conversations")
      .select("id, user1_id, user2_id")
      .or(`user1_id.eq.${currentUserId},user2_id.eq.${currentUserId}`);

    if (!convs) return;

    const lastMsgs: Record<string, any> = {};

    // 2. For each conversation, get the latest message
    for (const conv of convs) {
      const otherUserId = conv.user1_id === currentUserId ? conv.user2_id : conv.user1_id;
      
      const { data: msgs } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conv.id)
        .order("created_at", { ascending: false })
        .limit(1);
        
      if (msgs && msgs.length > 0) {
        lastMsgs[otherUserId] = msgs[0];
      }
    }
    setLastMessages(lastMsgs);
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!conversation) return;

    const channel = supabase
      .channel(`chat_room_${conversation.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversation.id}` },
        (payload) => {
          setMessages((prev) => {
            if (prev.find(m => m.id === payload.new.id)) return prev;
            return [...prev, payload.new];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversation, supabase]);

  const startConversation = async (otherUser: any, currentUser: any) => {
    setSelectedUser(otherUser);
    const uId = currentUser ? currentUser.id : user.id;

    const { data: existing } = await supabase
      .from("conversations")
      .select("*")
      .or(`and(user1_id.eq.${uId},user2_id.eq.${otherUser.id}),and(user1_id.eq.${otherUser.id},user2_id.eq.${uId})`)
      .single();

    let convId = existing?.id;

    if (!convId) {
      const { data: newConv } = await supabase
        .from("conversations")
        .insert({ user1_id: uId, user2_id: otherUser.id })
        .select()
        .single();
      convId = newConv?.id;
    }

    if (convId) {
      setConversation({ id: convId });

      const { data: msgs } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", convId)
        .order("created_at", { ascending: true });
      
      if (msgs) setMessages(msgs);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !conversation) return;

    const content = newMessage.trim();
    setNewMessage("");

    const tempId = crypto.randomUUID(); 
    const tempMessage = {
      id: tempId,
      conversation_id: conversation.id,
      sender_id: user.id,
      content: content,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempMessage]);

    await supabase.from("messages").insert({
      id: tempId,
      conversation_id: conversation.id,
      sender_id: user.id,
      content: content,
    });
    
    // Update last message preview instantly
    setLastMessages(prev => ({
      ...prev,
      [selectedUser.id]: tempMessage
    }));
  };

  if (!mounted || !user) return <div className="p-8">Loading...</div>;

  return (
    <div className="flex flex-col md:flex-row h-screen bg-gray-50 text-gray-900 pb-16 md:pb-0">
      <Navbar />
      <div className="flex-1 flex overflow-hidden w-full h-[calc(100vh-60px)] md:h-screen">
        
        {/* Chat List */}
        <div className={`w-full md:w-80 bg-white border-r border-gray-200 flex-col ${selectedUser ? 'hidden md:flex' : 'flex'}`}>
          <div className="p-4 border-b border-gray-200 sticky top-0 bg-white z-10">
            <h2 className="text-xl font-bold">Chats</h2>
          </div>
          <div className="flex-1 overflow-y-auto">
            {profiles.map((profile) => {
              const lastMsg = lastMessages[profile.id];
              return (
                <button
                  key={profile.id}
                  onClick={() => startConversation(profile, user)}
                  className={`w-full text-left p-4 hover:bg-gray-50 border-b border-gray-100 flex items-center gap-3 ${selectedUser?.id === profile.id ? 'bg-blue-50' : ''}`}
                >
                  <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-500 uppercase shrink-0">
                    {profile.username?.charAt(0) || "U"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{profile.display_name}</p>
                    <p className="text-sm text-gray-500 truncate">
                      {lastMsg ? (lastMsg.sender_id === user.id ? `You: ${lastMsg.content}` : lastMsg.content) : "Start a conversation"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chat Room */}
        <div className={`flex-1 flex-col bg-white md:bg-gray-50 ${selectedUser ? 'flex' : 'hidden md:flex'}`}>
          {selectedUser ? (
            <>
              <div className="p-4 bg-white border-b border-gray-200 flex items-center shadow-sm z-10">
                <button onClick={() => setSelectedUser(null)} className="md:hidden mr-4 text-gray-600 font-bold p-2">
                  &larr;
                </button>
                {/* Link fixed to use username correctly */}
                <Link href={`/user/${selectedUser.username}`} className="hover:underline">
                  <h3 className="font-bold text-lg">{selectedUser.display_name}</h3>
                </Link>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 pb-4">
                {messages.map((msg) => {
                  const isMe = msg.sender_id === user.id;
                  return (
                    <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] md:max-w-[70%] p-3 rounded-2xl ${isMe ? 'bg-blue-600 text-white rounded-br-sm' : 'bg-white border border-gray-200 text-gray-900 rounded-bl-sm'}`}>
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <div className="p-4 bg-white border-t border-gray-200 mb-16 md:mb-0">
                <form onSubmit={sendMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 border border-gray-300 rounded-full px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button type="submit" className="bg-blue-600 text-white px-6 py-2 rounded-full font-medium hover:bg-blue-700">
                    Send
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-500">
              Select a user to start chatting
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
