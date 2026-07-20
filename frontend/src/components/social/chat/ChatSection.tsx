import { useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { useSocket } from "../../../context/SocketContext";
import { useChat } from "../../../hooks/useChat";

import { ChatHeader } from "./ChatHeader";
import { ChatMessageList } from "./ChatMessageList";
import { ChatGameInvite } from "./ChatGameInvite";
import { ChatInput } from "./ChatInput";

import type { GameInvitation } from "../social.types";

type ChatSectionProps = {
  selectedFriend?: { id: number; username: string; avatarUrl: string | null; status: "ONLINE" | "OFFLINE" } | null;
  incomingGameInvite?: GameInvitation | null;
  onInviteGame?: (friendId: number, initialTimeSecs: number, incrementMs: number) => void;
  onAcceptGameInvite?: () => void;
  onDeclineGameInvite?: () => void;
  gameActionPending?: boolean;

  invitingFriendId?: number | null;
  onCancelInvite?: () => void;
};

const TIME_PRESETS = [
  { label: "Blitz 3+2", initialTimeSecs: 180, incrementMs: 2000 },
  { label: "Rapide 5+0", initialTimeSecs: 300, incrementMs: 0 },
  { label: "Classique 10+0", initialTimeSecs: 600, incrementMs: 0 },
];

export function ChatSection({
  selectedFriend,
  incomingGameInvite = null,
  onInviteGame,
  onAcceptGameInvite,
  onDeclineGameInvite,
  gameActionPending = false,

  invitingFriendId = null,
  onCancelInvite,
}: ChatSectionProps): JSX.Element {

  const { accessToken, user } = useAuth();
  const { socket } = useSocket();

  const selectedFriendId = selectedFriend?.id ?? null;

  // Time control picker: preset index, or -1 for a custom value
  const [presetIndex, setPresetIndex] = useState(0);
  const [customMinutes, setCustomMinutes] = useState(5);
  const [customIncrement, setCustomIncrement] = useState(0);

  const timeControl =
    presetIndex >= 0
      ? { initialTimeSecs: TIME_PRESETS[presetIndex].initialTimeSecs, incrementMs: TIME_PRESETS[presetIndex].incrementMs }
      : { initialTimeSecs: customMinutes * 60, incrementMs: customIncrement * 1000 };

  const isTimeControlValid =
    Number.isInteger(timeControl.initialTimeSecs) &&
    timeControl.initialTimeSecs >= 60 &&
    timeControl.initialTimeSecs <= 3600 &&
    Number.isInteger(timeControl.incrementMs) &&
    timeControl.incrementMs >= 0 &&
    timeControl.incrementMs <= 60000;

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

  // fonction pour bloquer quelqu'un
  const handleBlockClick = async () => {
    try {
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

  // true si j'ai deja demandé un ami a faire une game
  const isInvitingSelectedFriend =
    invitingFriendId !== null && invitingFriendId === selectedFriendId;

  const handleGameButtonClick = () => {
    if (!selectedFriendId) return;

    if (isInvitingSelectedFriend) {
      onCancelInvite?.();
    } else {
      onInviteGame?.(
        selectedFriendId,
        timeControl.initialTimeSecs,
        timeControl.incrementMs,
      );
    }
  };

  return (
    <section className="flex h-full w-full max-w-md mx-auto flex-col rounded-xl border border-tavern-divider/40 bg-tavern-ink/30 p-6 overflow-hidden">

      <ChatHeader
        friendProfile={selectedFriend}
        selectedFriendId={selectedFriendId}
        friendProfile={selectedFriend}
        isBlockedByMe={isBlockedByMe}
        error={error}
        onBlock={handleBlockClick}
        onUnblock={handleUnblockClick}
      />

      {!selectedFriendId && (
        <p className="text-tavern-gold-light">Open a chat from the Friends tab (Chat button).</p>
      )}

      {selectedFriendId && (
        <>
          {/* propose match: time control picker */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1.5">
              {TIME_PRESETS.map((preset, index) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setPresetIndex(index)}
                  className={
                    "rounded-md px-2.5 py-1 text-xs font-medium border " +
                    (presetIndex === index
                      ? "bg-tavern-gold text-tavern-black border-tavern-gold"
                      : "bg-tavern-ink/40 text-tavern-gold-light border-tavern-divider/40 hover:bg-tavern-ink/70")
                  }
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPresetIndex(-1)}
                className={
                  "rounded-md px-2.5 py-1 text-xs font-medium border " +
                  (presetIndex === -1
                    ? "bg-tavern-gold text-tavern-black border-tavern-gold"
                    : "bg-tavern-ink/40 text-tavern-gold-light border-tavern-divider/40 hover:bg-tavern-ink/70")
                }
              >
                Custom
              </button>
            </div>

            {presetIndex === -1 && (
              <div className="flex items-center gap-2 text-xs text-tavern-gold-light">
                <label className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(Number(e.target.value))}
                    className="w-14 rounded-md bg-tavern-ink/40 border border-tavern-divider/40 px-2 py-1 text-tavern-cream"
                  />
                  min
                </label>
                <span>+</span>
                <label className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={customIncrement}
                    onChange={(e) => setCustomIncrement(Number(e.target.value))}
                    className="w-14 rounded-md bg-tavern-ink/40 border border-tavern-divider/40 px-2 py-1 text-tavern-cream"
                  />
                  s / move
                </label>
              </div>
            )}

            <button
              type="button"
              disabled={
                gameActionPending ||
                (!isInvitingSelectedFriend && (!isTimeControlValid || !!invitationForCurrentConversation))
              }
              onClick={handleGameButtonClick}
              className={
                "w-max rounded-md px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed " +
                (isInvitingSelectedFriend
                  ? "bg-tavern-danger text-tavern-cream hover:bg-tavern-danger-light disabled:bg-tavern-danger/40"
                  : "bg-tavern-gold text-tavern-black hover:brightness-110 disabled:bg-tavern-gold/40")
              }
            >
              {gameActionPending
                ? "Inviting..."
                : isInvitingSelectedFriend
                  ? "Cancel invitation"
                  : "Propose a match"}
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            <ChatMessageList
              messages={messages}
              loading={loading}
              userId={user?.id}
              myAvatarUrl={user?.avatarUrl}
              friendAvatarUrl={selectedFriend?.avatarUrl}
              myUsername={user?.username}
              friendUsername={selectedFriend?.username}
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