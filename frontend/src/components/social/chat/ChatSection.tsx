import { useEffect, useState } from "react";
import { listConversations, listMessages } from "../../../api/chat";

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

export function ChatSection(): JSX.Element {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedFriendId, setSelectedFriendId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);

  // pour afficher les conversations
  useEffect(() => {
    let cancelled = false;

    async function loadConversations() {
      setLoading(true);
      setError(null);

      try {
        const data = await listConversations();
        if (cancelled) return;
        setConversations(data);
        if (data.length > 0) {
          setSelectedFriendId(data[0].friendId);
        }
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
    loadConversations();

    return () => {
      cancelled = true;
    };
  }, []);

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

  return (
    <section className="w-full max-w-3xl mt-10 rounded-xl border border-white/10 bg-white/5 p-4">
      <h2 className="text-xl font-semibold mb-3">Chat</h2>

      {loading && <p className="text-gray-400">Chargement du chat...</p>}
      {error && <p className="text-red-400 mb-2">{error}</p>}

      {!loading && conversations.length === 0 && (
        <p className="text-gray-400">Aucune conversation</p>
      )}

      {!loading && conversations.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[280px_1fr]">

          {/* la liste des conversations avec un boutton pour choisir quelle conversion on regarde */}
          <ul className="flex flex-col gap-2">
            {conversations.map((conversation) => {
              const isSelected = selectedFriendId === conversation.friendId;

              return (
                <li key={conversation.friendId}>
                  <button
                    type="button"
                    onClick={() => setSelectedFriendId(conversation.friendId)}
                    className={
                      "w-full rounded-lg px-4 py-3 text-left bg-white/5 hover:bg-white/10 " +
                      (isSelected ? "ring-1 ring-indigo-400" : "")
                    }
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{conversation.friendName}</span>
                    </div>

                    <p className="mt-1 text-sm text-gray-400 truncate">
                      {conversation.lastMessage}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* pour afficher la discussion de la conversation ciblé par selectedFriendId */}
          <div className="rounded-lg bg-black/20 p-4">
            {!selectedFriendId && (
              <p className="text-gray-400">Sélectionne une conversation.</p>
            )}

            {selectedFriendId && messages.length === 0 && (
              <p className="text-gray-400">Pas encore de messages.</p>
            )}

            {selectedFriendId && messages.length > 0 && (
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
            )}
          </div>
        </div>
      )}
    </section>
  );
}