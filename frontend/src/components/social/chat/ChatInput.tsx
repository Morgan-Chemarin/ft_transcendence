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
      onError(e instanceof Error ? e.message : "Error sending message");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-4">
      <div className="h-5 mb-1">
        {isFriendTyping && !isBlockedByMe && !amIBlocked && (
          <p className="text-xs italic text-tavern-gold-light">Is typing...</p>
        )}
      </div>

      <div className="flex gap-2">
        {isBlockedByMe ? (
          <p className="text-sm text-tavern-danger-light w-full text-center p-2 bg-tavern-danger/10 rounded">You have blocked this user.</p>
        ) : amIBlocked ? (
          <p className="text-sm text-tavern-gold-light w-full text-center p-2">You can no longer send messages to this user.</p>
        ) : (
          <>
            <input
              type="text"
              value={text}
              onChange={(e) => handleTextChange(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              onBlur={stopTyping}
              placeholder="Write a message..."
              className="flex-1 rounded-lg bg-tavern-ink/40 px-3 py-2 text-sm text-tavern-cream outline-none"
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={sending}
              className="rounded-lg bg-tavern-gold px-4 py-2 text-sm font-medium text-tavern-black hover:brightness-110 disabled:cursor-not-allowed disabled:bg-tavern-gold/40"
            >
              {sending ? "Sending..." : "Send"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}