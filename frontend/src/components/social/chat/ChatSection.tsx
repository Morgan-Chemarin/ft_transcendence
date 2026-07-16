import { useEffect, useState, useRef } from "react";
import { 
      getConversation,
      sendMessage,
      blockUser,
      unblockUser,
      getBlockStatus,
      markAsRead,
      type ChatMessage,
    } from "../../../api/chat";
import { useAuth } from "../../../context/AuthContext";
import { useSocket } from "../../../context/SocketContext";
import type { GameInvitation } from "../social.types";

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
  incomingGameInvite?: GameInvitation | null;
  onInviteGame?: (friendId: number) => void;
  onAcceptGameInvite?: () => void;
  onDeclineGameInvite?: () => void;
  gameActionPending?: boolean;
};

const TYPING_TIMEOUT_MS = 2500;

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

export function ChatSection({
  forcedFriendId = null,
  incomingGameInvite = null,
  onInviteGame,
  onAcceptGameInvite,
  onDeclineGameInvite,
  gameActionPending = false,
}: ChatSectionProps): JSX.Element {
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

  // pour block/unblock
  const [isBlockedByMe, setIsBlockedByMe] = useState(false);
  const [amIBlocked, setAmIBlocked] = useState(false);

  const [isFriendTyping, setIsFriendTyping] = useState(false);
  const isMeTypingRef = useRef(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
        const blockStatus = await getBlockStatus(accessToken, selectedFriendId);
        
        if (cancelled) return;

        setIsBlockedByMe(!!blockStatus.blockedByMe);
        setAmIBlocked(!!blockStatus.blockedByThem);

        const conversationMapped = data.messages
          .map((m) => toMessage(m, selectedFriendId))
          .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
          
        setMessages(conversationMapped);

        // dans son propre try/catch pour afficher la discussion meme si markAsRead retourne une erreur
        try {
          await markAsRead(accessToken, selectedFriendId);
        } catch (readError) {
          console.warn("markAsRead failed", readError);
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
    loadConversation();

    return () => {
      cancelled = true;
    };
  }, [selectedFriendId, accessToken]);

  //  quand on change de conversation on reset isTyping
  useEffect(() => {
    setIsFriendTyping(false);
    isMeTypingRef.current = false;
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
  }, [selectedFriendId]);

  // useEffect for on ws ( pour recevoir socket)
  useEffect(() => {
    if (!socket || !selectedFriendId) return;

    const msg = (dto: any) => {
      if (dto.senderId !== selectedFriendId && dto.friendId !== selectedFriendId)
        return;

      setMessages((prev) => [...prev, toMessage(dto, selectedFriendId)]);
    }

    const onBlocked = (dto: { blockedBy: number }) => {
      if (dto.blockedBy === selectedFriendId) {
        setAmIBlocked(true);
      }
    };

    const onUnblocked = (dto: { unblockedBy: number }) => {
      if (dto.unblockedBy === selectedFriendId) {
        setAmIBlocked(false);
      }
    };

    const onUserTyping = (dto: { userId: number }) => {
      if (dto.userId === selectedFriendId) {
        setIsFriendTyping(true);
      }
    };

    const onUserStopTyping = (dto: { userId: number }) => {
      if (dto.userId === selectedFriendId) {
        setIsFriendTyping(false);
      }
    };

    // new_message
    // user_blocked
    // user_unblocked
    // user_typing
    // user_stop_typing

    // message_read

    socket.on("new_message", msg);
    socket.on("user_blocked", onBlocked);
    socket.on("user_unblocked", onUnblocked);
    socket.on("user_typing", onUserTyping);
    socket.on("user_stop_typing", onUserStopTyping);

    return () => {
      socket.off("new_message", msg);
      socket.off("user_blocked", onBlocked);
      socket.off("user_unblocked", onUnblocked);
      socket.off("user_typing", onUserTyping);
      socket.off("user_stop_typing", onUserStopTyping);
    }
  }, [socket, selectedFriendId]) //! selectefFriendId ?


  // nettoyer timer quand composant detruit
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  //! Fonctions pour envoyer aux back ( REST / ws )

  // foncction pour envoyer par ws  stop_typing au back et  reset letat de isTyping
  function stopTyping() {
    if (!socket || !selectedFriendId) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (isMeTypingRef.current) {
      isMeTypingRef.current = false;
      socket.emit("stop_typing", { recipientId: selectedFriendId });
    }
  }

  // fonction appelle a chaque caractere ecrit dans linput
  function handleTextChange(value: string) {
    setText(value);

    if (!socket || !selectedFriendId) return;
    if (isBlockedByMe || amIBlocked) return;

    if (!value.trim()) {
      stopTyping();
      return;
    }

    if (!isMeTypingRef.current) {
      isMeTypingRef.current = true;
      socket.emit("typing", { recipientId: selectedFriendId });
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    //  pour definir au bout de combien de temps on dit au back jarrete decrire
    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
    }, TYPING_TIMEOUT_MS);
  }

  // fonction pour envoyer le message par REST
  async function onSend() {
    if (!selectedFriendId || !accessToken) return;

    const content = text.trim();
    if (!content) return;

    setSending(true);
    setError(null);

    try {
      const dto = await sendMessage(accessToken, selectedFriendId, content);
      setMessages((prev) => [...prev, toMessage(dto, selectedFriendId)]);
      setText("");
      stopTyping();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur envoi message");
    } finally {
      setSending(false);
    }
  }

  // fonction pour bloquer quelqu'un
  async function handleBlockClick() {
    if (!selectedFriendId || !accessToken) return;
    try {
      stopTyping();
      await blockUser(accessToken, selectedFriendId);
      setIsBlockedByMe(true);
    } catch(e) {
      setError(e instanceof Error ? e.message : "Erreur blocage");
    }
  }

  // fonction pour debloquer quelqu'un
  async function handleUnblockClick() {
    if (!selectedFriendId || !accessToken) return;
    try {
      await unblockUser(accessToken, selectedFriendId);
      setIsBlockedByMe(false);
    } catch(e) {
      setError(e instanceof Error ? e.message : "Erreur déblocage");
    }
  }

  const invitationForCurrentConversation =
  incomingGameInvite?.fromUserId === selectedFriendId
    ? incomingGameInvite
    : null;

  return (
    <section className="w-full max-w-3xl rounded-xl border border-white/10 bg-white/5 p-4">
      
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-xl font-semibold">Chat</h2>
        {selectedFriendId && (
          isBlockedByMe ? (
             <button onClick={handleUnblockClick} className="text-xs bg-red-600/20 text-red-400 border border-red-500 rounded px-2 py-1">Débloquer l'utilisateur</button>
          ) : (
             <button onClick={handleBlockClick} className="text-xs text-gray-400 hover:text-red-400">Bloquer</button>
          )
        )}
      </div>

      {!selectedFriendId && (
        <p className="text-gray-400">
          Ouvre un chat depuis l'onglet Amis (bouton Chat).
        </p>
      )}

      {selectedFriendId && loading && (
        <p className="text-gray-400">Chargement des messages...</p>
      )}

      {error && <p className="text-red-400 mb-2">{error}</p>}

      
      {/* proposer match */}
      <button
        type="button"
        disabled={gameActionPending}
        onClick={() => onInviteGame?.(selectedFriendId!)}
        className="rounded-md bg-indigo-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-indigo-500/40"
      >
        {gameActionPending ? "Invitation..." : "Proposer un match"}
      </button>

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

      {invitationForCurrentConversation && (
        <div className="mt-4 rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-3">
          <p className="text-sm text-emerald-100">
            <span className="font-semibold">
              {invitationForCurrentConversation.fromUsername}
            </span>{" "}
            vous propose une partie.
          </p>

          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={gameActionPending}
              onClick={onAcceptGameInvite}
              className="rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-500/40"
            >
              {gameActionPending ? "Connexion..." : "Accepter"}
            </button>

            <button
              type="button"
              disabled={gameActionPending}
              onClick={onDeclineGameInvite}
              className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-400 disabled:cursor-not-allowed disabled:bg-red-500/40"
            >
              Refuser
            </button>
          </div>
        </div>
      )}

      {selectedFriendId && (
        <div className="mt-2 h-5">
          {isFriendTyping && !isBlockedByMe && !amIBlocked && (
            <p className="text-xs italic text-gray-400">En train d'écrire...</p>
          )}
        </div>
      )}

      {selectedFriendId && (
        <div className="mt-4 flex gap-2">
          {isBlockedByMe ? (
            <p className="text-sm text-red-400 w-full text-center p-2 bg-red-900/10 rounded">Vous avez bloqué cet utilisateur.</p>
          ) : amIBlocked ? (
             <p className="text-sm text-gray-400 w-full text-center p-2">Vous ne pouvez plus envoyer de message à cet utilisateur.</p>
          ) : (
             <>
              <input
                type="text"
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                onBlur={stopTyping}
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
            </>
          )}
        </div>
      )}

    </section>
  );
}