import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { useSocket } from "../../../context/SocketContext";
import { useChat } from "../../../hooks/useChat";

import { ChatHeader } from "./ChatHeader";
import { ChatMessageList } from "./ChatMessageList";
import { ChatGameInvite } from "./ChatGameInvite";
import { ChatInput } from "./ChatInput";

import type { GameInvitation } from "../social.types";

type ChatSectionProps = {
  selectedFriend?: { id: number; username: string; avatarUrl: string | null } | null;
  forcedFriendId?: number | null;
  incomingGameInvite?: GameInvitation | null;
  onInviteGame?: (friendId: number) => void;
  onAcceptGameInvite?: () => void;
  onDeclineGameInvite?: () => void;
  gameActionPending?: boolean;
};

export function ChatSection({
  selectedFriend,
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
    <section className="flex h-full w-full max-w-md mx-auto flex-col rounded-xl border border-white/10 bg-white/5 p-6 overflow-hidden">      
    
      <ChatHeader
        friendProfile={selectedFriend}
        selectedFriendId={selectedFriend?.id || null} 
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

          <div className="flex-1 min-h-0 overflow-hidden">
            <ChatMessageList 
              messages={messages} 
              loading={loading}
              userId={user?.id}
            />
          </div>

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