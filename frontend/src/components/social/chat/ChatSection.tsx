import { useEffect, useState } from "react";
import { 
      getConversation,
      listMessages,
      sendMessage,
      type ChatMessage,
    } from "../../../api/chat";
import { useAuth } from "../../../context/AuthContext";
import { useSocket } from "../../../context/SocketContext";

export type MessageStatus = "sending" | "sent" | "failed";

export type Conversation = {
  friendId: number;
  friendName: string;
  lastMessage: string;
  lastAt: string | null;
  unreadCount: number;
  online: boolean;
};

export type Message = {
  id: number;
  friendId: number;
  senderId: number;
  content: string;
  createdAt: string;
  status: MessageStatus;
};

type ChatSectionProps = {
  forcedFriendId?: number | null;
};

function toMessage(dto: ChatMessage, friendId: number): Message {
  return {
    id: dto.id,
    friendId,
    senderId: dto.senderId,
    content: dto.content,
    createdAt: dto.createdAt,
    status: "sent",
  };
}

export function ChatSection({ forcedFriendId = null }: ChatSectionProps): JSX.Element {
  const { accessToken } = useAuth();
  const { socket } = useSocket();
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // cibler une conversation
  const [selectedFriendId, setSelectedFriendId] = useState<number | null>(null);
  // afficher les messages de la discussion
  const [messages, setMessages] = useState<Message[]>([]);
  
  // pour onSend
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  // 
  useEffect(() => {
    if (forcedFriendId) {
      setSelectedFriendId(forcedFriendId);
    }
  }, [forcedFriendId]);

  // pour afficher les conversations
  useEffect(() => {

    if (!selectedFriendId || !accessToken) {
      setMessages([]);
      return;
    }

    let cancelled = false;

    async function loadConversation() {
      setLoading(true);
      setError(null);

      try {
        const data = await getConversation(accessToken, selectedFriendId);
        if (cancelled) return;

        const conversationMapped = data.messages
          .map((m) => toMessage(m, selectedFriendId))
          .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
          
        setMessages(conversationMapped);

        // markAsRead
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Erreur chargement chat");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadConversation();

    return () => {
      cancelled = true;
    };
  }, [forcedFriendId, accessToken]);

  // pour lister les messages d'une discussion
  useEffect(() => {
    if (!selectedFriendId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    async function loadMessages() {
      try {
        const data = await listMessages(selectedFriendId);
        if (cancelled) return;
        setMessages(data);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Erreur chargement messages");
        }
      }
    }
    loadMessages();

    return () => {
      cancelled = true;
    };
  }, [selectedFriendId]);

  // useEffect for on ws ( pour recevoir un message )

  async function onSend() {
    if (!selectedFriendId) return;
    const content = text.trim();
    if (!content) return;
    setSending(true);

    try {
      const newMessage = await sendMessage(selectedFriendId, content, 1);
      setMessages((prev) => [...prev, newMessage]);
      setConversations((prev) =>
        prev
          .map((conversation) =>
            conversation.friendId === selectedFriendId
              ? {
                  ...conversation,
                  lastMessage: newMessage.content,
                  lastAt: newMessage.createdAt,
                }
              : conversation,
          )
          .sort((a, b) => {
            const aTime = a.lastAt ? Date.parse(a.lastAt) : 0;
            const bTime = b.lastAt ? Date.parse(b.lastAt) : 0;
            return bTime - aTime;
          }),
      );
      
      setText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur envoi message");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="w-full max-w-3xl rounded-xl border border-white/10 bg-white/5 p-4">
      <h2 className="text-xl font-semibold mb-3">Chat</h2>

      {!selectedFriendId && (
        <p className="text-gray-400">
          Ouvre un chat depuis l'onglet Amis (bouton Chat).
        </p>
      )}

      {selectedFriendId && loading && (
        <p className="text-gray-400">Chargement des messages...</p>
      )}

      {error && <p className="text-red-400 mb-2">{error}</p>}

      {selectedFriendId && !loading && messages.length === 0 && (
        <p className="text-gray-400">Pas encore de messages.</p>
      )}
      
      {selectedFriendId && messages.length > 0 && (
        <div className="rounded-lg bg-black/20 p-4">
          <div className="flex flex-col gap-2">
            {messages.map((message) => (
              <div
                key={message.id}
                className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white"
              >
                <p>{message.content}</p>
                <p className="mt-1 text-xs text-gray-400">
                  {new Date(message.createdAt).toLocaleTimeString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedFriendId && (
        <div className="mt-4 flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ecris un message..."
            className="flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm text-white outline-none"
          />

          <button
            type="button"
            onClick={onSend}
            disabled={sending}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-indigo-500/40"
          >
            {sending ? "Envoi..." : "Envoyer"}
          </button>
        </div>
      )}

    </section>
  );
}