import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { useSocket } from "../../../context/SocketContext";
import type { GameInvitation } from "../social.types";

import { useChat } from "../../../hooks/useChat";
import { ChatHeader } from "./ChatHeader";
import { ChatMessageList } from "./ChatMessageList";
import { ChatGameInvite } from "./ChatGameInvite";
import { ChatInput } from "./ChatInput";
import type { ChatMessage } from "../../../api/chat";

export type MessageStatus = "sending" | "sent" | "failed" | "read";

// on utilise le formatt brut + norte status
export type UIChatMessage = ChatMessage & { 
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

export function ChatSection({
  forcedFriendId = null,
  incomingGameInvite = null,
  onInviteGame,
  onAcceptGameInvite,
  onDeclineGameInvite,
  gameActionPending = false,
}: ChatSectionProps): JSX.Element {

  const { accessToken, user } = useAuth();
  const { socket } = useSocket();
  const [selectedFriendId, setSelectedFriendId] = useState<number | null>(null);

  const {
    loading,
    error,
    setError,
    messages,
    isBlockedByMe,
    amIBlocked,
    isFriendTyping,
    onSendMessage,
    onBlockClick,
    onUnblockClick
  } = useChat(selectedFriendId, accessToken, socket);

  useEffect(() => {
    if (forcedFriendId)
      setSelectedFriendId(forcedFriendId);
  }, [forcedFriendId]);

  // fonction pour bloquer quelqu'un
  const handleBlockClick = async () => {
    try{
      await onBlockClick();
    } 
    catch (e) {
      setError(e instanceof Error ? e.message : "Erreur blocage");
    }
  };

  // fonction pour debloquer quelqu'un
  const handleUnblockClick = async () => {
    try {
      await onUnblockClick();
    } 
    catch (e) {
      setError(e instanceof Error ? e.message : "Erreur déblocage");
    }
  };

  const invitationForCurrentConversation = 
    incomingGameInvite?.fromUserId === selectedFriendId ? incomingGameInvite : null;

  return (
    <section className="w-full max-w-3xl rounded-xl border border-white/10 bg-white/5 p-4">
      
      <ChatHeader 
        selectedFriendId={selectedFriendId}
        isBlockedByMe={isBlockedByMe}
        error={error}
        onBlock={handleBlockClick}
        onUnblock={handleUnblockClick}
      />

      {!selectedFriendId && (
        <p className="text-gray-400">Ouvre un chat depuis l'onglet Amis (bouton Chat).</p>
      )}

      {selectedFriendId && (
        <>
          {/* proposer match */}
          <button
            type="button"
            disabled={gameActionPending}
            onClick={() => onInviteGame?.(selectedFriendId)}
            className="w-max rounded-md bg-indigo-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-indigo-500/40"
          >
            {gameActionPending ? "Invitation..." : "Proposer un match"}
          </button>

          <ChatMessageList 
            messages={messages} 
            loading={loading}
            userId={user?.id}
          />

          <ChatGameInvite 
            invitation={invitationForCurrentConversation}
            gameActionPending={gameActionPending}
            onAccept={onAcceptGameInvite!}
            onDecline={onDeclineGameInvite!}
          />

          <ChatInput 
            selectedFriendId={selectedFriendId}
            socket={socket}
            isBlockedByMe={isBlockedByMe}
            amIBlocked={amIBlocked}
            isFriendTyping={isFriendTyping}
            onSendMessage={onSendMessage}
            onError={setError}
          />

        </>
      )}
    </section>
  );
}