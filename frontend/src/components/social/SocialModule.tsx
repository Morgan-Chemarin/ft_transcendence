import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSocket } from "../../context/SocketContext";
import { ChatSection } from "./chat/ChatSection";
import { FriendSection } from "./friends/FriendSection";
import type { GameInvitation } from "./social.types";

type SocialTab = "friends" | "chats";

export function SocialModule(): JSX.Element {
  const { socket } = useSocket();
  const navigate = useNavigate();

  const [incomingGameInvite, setIncomingGameInvite] = useState<GameInvitation | null>(null);
  const [invitingFriendId, setInvitingFriendId] = useState<number | null>(null);
  const [gameActionPending, setGameActionPending] = useState(false);
  const [pendingGameId, setPendingGameId] = useState<number | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SocialTab>("friends");
  const [chatTargetFriendId, setChatTargetFriendId] = useState<number | null>(null);

  const [toastError, setToastError] = useState<string | null>(null);

  const handleOpenChat = (friendId: number) => {
    setChatTargetFriendId(friendId);
    setActiveTab("chats");
    setIsOpen(true);
  };

  const handleInviteGame = (friendId: number) => {
    if (!socket) return;

    setInvitingFriendId(friendId);
    socket.emit("invite_game", { opponentId: friendId });
  };

  const handleCancelInvite = () => {
    if (!socket || !pendingGameId) return;
    socket.emit("cancel_invitation", { gameId: pendingGameId });
    setInvitingFriendId(null);
    setPendingGameId(null);
  };

  const handleAcceptGameInvite = () => {
    if (!socket || !incomingGameInvite) return;

    setGameActionPending(true);
    socket.emit("accept_game", { gameId: incomingGameInvite.gameId });
  };

  const handleDeclineGameInvite = () => {
    if (!socket || !incomingGameInvite) return;
    socket.emit("decline_game", { gameId: incomingGameInvite.gameId });
    setIncomingGameInvite(null);
  };

  //!!!!!!!!!!!!!!!!! 

  useEffect(() => {
    if (!socket) return;

    const recoverPendingGames = () => {
      socket.emit("game_recover");
    };

    const handleGameInvitation = (data: GameInvitation) => {
      setIncomingGameInvite(data);
    };

    const handleInviteSent = (data: { gameId: number }) => {
      setPendingGameId(data.gameId);
    };

    const handleInvitationPending = (data: { gameId: number; opponentId: number }) => {
      setInvitingFriendId(data.opponentId);
      setPendingGameId(data.gameId);
    };

    const handleInvitationCancelled = () => {
      setIncomingGameInvite(null);
    };

    const handleGameStart = (data: {
      gameId: number;
      whiteId: number;
    }) => {
      setIncomingGameInvite(null);
      setInvitingFriendId(null);
      setPendingGameId(null);
      setGameActionPending(false);
      navigate(`/game/${data.gameId}`, {
        state: { whiteId: data.whiteId },
      });
    };

    const handleInvitationDeclined = () => {
      setInvitingFriendId(null);
      setPendingGameId(null);
      setGameActionPending(false);
    };

    const handleSocketError = (errorMessage: string) => {
      console.log("Erreur WS reçue :", errorMessage);
      setToastError(errorMessage);
      setTimeout(() => {
        setToastError(null);
      }, 4000);
      setInvitingFriendId(null);
      setPendingGameId(null);
      setGameActionPending(false);
      setIncomingGameInvite(null);
    };
    socket.on("connect", recoverPendingGames);
    socket.on("game_invitation", handleGameInvitation);
    socket.on("game_start", handleGameStart);
    socket.on("invitation_declined", handleInvitationDeclined);
    socket.on("game_invitation:sent", handleInviteSent);
    socket.on("invitation_pending", handleInvitationPending);
    socket.on("invitation_cancelled", handleInvitationCancelled);
    socket.on("socket_error", handleSocketError);

    if (socket.connected) {
      recoverPendingGames();
    }

    return () => {
      socket.off("connect", recoverPendingGames);
      socket.off("game_invitation", handleGameInvitation);
      socket.off("game_start", handleGameStart);
      socket.off("invitation_declined", handleInvitationDeclined);
      socket.off("game_invitation:sent", handleInviteSent);
      socket.off("invitation_pending", handleInvitationPending);
      socket.off("invitation_cancelled", handleInvitationCancelled);
      socket.off("socket_error", handleSocketError);
    };
  }, [socket, navigate]);

  const tabClass = (tab: SocialTab) =>
    "px-3 py-1.5 rounded-lg text-sm font-medium border " +
    (activeTab === tab
      ? "bg-indigo-600 text-white border-indigo-500"
      : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10");

  return (
    <>
      {/* toast d'erreur */}
      {toastError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[1000] bg-red-600 text-white px-6 py-3 rounded-lg shadow-2xl border border-red-400 animate-pulse">
          {toastError}
        </div>
      )}

      {/* bouton open/close socialModule */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={
          "fixed z-[600] bg-slate-800 border border-white/20 text-sm font-semibold text-white shadow-lg hover:bg-indigo-600 " +
          "bottom-4 right-4 rounded-xl px-4 py-3 " +
          "md:bottom-auto md:top-1/2 md:right-0 md:-translate-y-1/2 md:rounded-l-xl md:rounded-r-none md:border-r-0 md:px-3 md:py-4 "
        }
      >
        {isOpen ? "✕" : "👥"}
      </button>

      <aside
        className={
          "bg-primary shadow-2xl transition-transform duration-300 " +
          "fixed z-[60] inset-0 h-dvh w-screen border-0 " +
          "md:absolute md:z-[40] md:inset-y-0 md:left-auto md:right-0 md:w-96 md:h-full md:border-l md:border-slate-800 " +
          (isOpen ? "translate-x-0" : "translate-x-full")
        }
      >
        <div className="flex h-full flex-col items-center">

          <h2 className="text-3xl text-center p-4">Social</h2>

          {/* pour changer d'onglet */}
          <div className="mb-4 flex gap-2">
            <button type="button" className={tabClass("friends")} onClick={() => setActiveTab("friends")}>
              Amis
            </button>
            <button type="button" className={tabClass("chats")} onClick={() => setActiveTab("chats")}>
              Chats
            </button>
          </div>

          {/* afficher l'onglet actif */}
          <div className="flex-1 overflow-y-auto pr-1">

            {activeTab === "friends" && (
              <FriendSection
                onOpenChat={handleOpenChat}
                invitingFriendId={invitingFriendId}
                onCancelInvite={handleCancelInvite}
              />
            )}

            {activeTab === "chats" && (
              <ChatSection
                forcedFriendId={chatTargetFriendId}
                onInviteGame={handleInviteGame}
                incomingGameInvite={incomingGameInvite}
                onAcceptGameInvite={handleAcceptGameInvite}
                onDeclineGameInvite={handleDeclineGameInvite}
                gameActionPending={gameActionPending}
              />
            )}

          </div>
        </div>
      </aside>
    </>
  );
}