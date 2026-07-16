import { useState, useRef, useEffect } from "react";

type ChatInputProps = {
  selectedFriendId: number | null;
  socket: any;
  isBlockedByMe: boolean;
  amIBlocked: boolean;
  isFriendTyping: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onError: (msg: string) => void;
};

const TYPING_TIMEOUT_MS = 2500;

export function ChatInput({ selectedFriendId, socket, isBlockedByMe, amIBlocked, isFriendTyping, onSendMessage, onError }: ChatInputProps) {
  // pour envoyer le text mie a jour a lecriture
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  
  const isMeTypingRef = useRef(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  function stopTyping() {
    if (!socket || !selectedFriendId)
      return;
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (isMeTypingRef.current) {
      isMeTypingRef.current = false;
      socket.emit("stop_typing", { recipientId: selectedFriendId });
    }
  }

  function handleTextChange(value: string) {
    setText(value);
    if (!socket || !selectedFriendId || isBlockedByMe || amIBlocked)
      return;

    if (!value.trim()) {
      stopTyping();
      return;
    }

    if (!isMeTypingRef.current) {
      isMeTypingRef.current = true;
      socket.emit("typing", { recipientId: selectedFriendId });
    }

    if (typingTimeoutRef.current)
      clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(stopTyping, TYPING_TIMEOUT_MS);
  }

  async function handleSend() {
    if (!selectedFriendId || !socket) //?
      return;

    const content = text.trim();
    if (!content)
      return;
    
    setSending(true);
    try {
      await onSendMessage(content);
      setText("");
      stopTyping();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Erreur envoi message");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-4">
      <div className="h-5 mb-1">
        {isFriendTyping && !isBlockedByMe && !amIBlocked && (
          <p className="text-xs italic text-gray-400">En train d'écrire...</p>
        )}
      </div>

      <div className="flex gap-2">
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
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              onBlur={stopTyping}
              placeholder="Ecris un message..."
              className="flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm text-white outline-none"
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={sending}
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-indigo-500/40"
            >
              {sending ? "Envoi..." : "Envoyer"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}