import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSocket } from "../../context/SocketContext";
import { ChatSection } from "./chat/ChatSection";
import { FriendSection } from "./friends/FriendSection";

import type { GameInvitation, SocialTab } from "./social.types";
import { useToast } from "../../lib/toast";

export function SocialModule(): JSX.Element {
  const { socket } = useSocket();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [incomingGameInvite, setIncomingGameInvite] = useState<GameInvitation | null>(null);
  const [invitingFriendId, setInvitingFriendId] = useState<number | null>(null);
  const [gameActionPending, setGameActionPending] = useState(false);
  const [pendingGameId, setPendingGameId] = useState<number | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SocialTab>("friends");

  const [selectedFriend, setSelectedFriend] = useState<{ 
    id: number; 
    username: string; 
    avatarUrl: string | null; 
    status: "ONLINE" | "OFFLINE";
  } | null>(null);

  const handleOpenChat = (friend: { id: number; username: string; avatarUrl: string | null; status: "ONLINE" | "OFFLINE"}) => {
  const [selectedFriend, setSelectedFriend] = useState<{ id: number; username: string; avatarUrl: string | null } | null>(null);

  const handleOpenChat = (friend: { id: number; username: string; avatarUrl: string | null }) => {
    setSelectedFriend(friend);
    setActiveTab("chats");
    setIsOpen(true);
  };

  const handleInviteGame = (friendId: number, initialTimeSecs: number, incrementMs: number) => {
    if (!socket) return;

    setGameActionPending(true);
    setInvitingFriendId(friendId);
    socket.emit("invite_game", { opponentId: friendId, initialTimeSecs, incrementMs });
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

    const handleGameInvitation = (data: GameInvitation) => {
      setIncomingGameInvite(data);
    };

    const handleInviteSent = (data: { gameId: number }) => {
      setPendingGameId(data.gameId);
      setGameActionPending(false);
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

    const handleFriendRemoved = (data: { removedBy: number }) => {
      setSelectedFriend((prevFriend) => {
        if (prevFriend?.id === data.removedBy) {
          setActiveTab("friends");
          return null;
        }
        return prevFriend;
      });

      setInvitingFriendId((prevId) => {
        if (prevId === data.removedBy) {
          setPendingGameId(null);
          return null;
        }
        return prevId;
      });

      setIncomingGameInvite((prevInvite) => {
        if (prevInvite?.fromUserId === data.removedBy) {
          return null;
        }
        return prevInvite;
      });
    };

    const handleAvatarUpdated = (data: { userId: number; avatarUrl: string }) => {
      setSelectedFriend((prev) =>
        prev?.id === data.userId ? { ...prev, avatarUrl: data.avatarUrl } : prev
      );
    };

    const handleUsernameChanged = (data: { userId: number; username: string }) => {
      setSelectedFriend((prev) =>
        prev?.id === data.userId ? { ...prev, username: data.username } : prev
      );
    };

    const handleSocketError = (errorMessage: string) => {
      showToast(errorMessage); 
  
      setInvitingFriendId(null);
      setPendingGameId(null);
      setGameActionPending(false);
    };

    // pour changer en direct si l'ami selected change de status
    const handleStatusChange = (data: { userId: number; status: "ONLINE" | "OFFLINE" }) => {
      setSelectedFriend((prev) => {
        if (prev && prev.id === data.userId) {
          return { ...prev, status: data.status };
        }
        return prev;
      });
    };

    socket.on("game_invitation", handleGameInvitation);
    socket.on("game_start", handleGameStart);
    socket.on("invitation_declined", handleInvitationDeclined);
    socket.on("game_invitation:sent", handleInviteSent);
    socket.on("invitation_pending", handleInvitationPending);
    socket.on("invitation_cancelled", handleInvitationCancelled);
    socket.on("error", handleSocketError);
    socket.on("user_status_changed", handleStatusChange);

    return () => {
      socket.off("game_invitation", handleGameInvitation);
      socket.off("game_start", handleGameStart);
      socket.off("invitation_declined", handleInvitationDeclined);
      socket.off("game_invitation:sent", handleInviteSent);
      socket.off("invitation_pending", handleInvitationPending);
      socket.off("invitation_cancelled", handleInvitationCancelled);
      socket.off("error", handleSocketError);
      socket.off("user_status_changed", handleStatusChange);
    };
  }, [socket, navigate]);
      socket.on("connect", recoverPendingGames);
      socket.on("game_invitation", handleGameInvitation);
      socket.on("game_start", handleGameStart);
      socket.on("invitation_declined", handleInvitationDeclined);
      socket.on("game_invitation:sent", handleInviteSent);
      socket.on("invitation_pending", handleInvitationPending);
      socket.on("invitation_cancelled", handleInvitationCancelled);
      socket.on("friend:removed", handleFriendRemoved);
      socket.on("avatar_updated", handleAvatarUpdated);
      socket.on("user_username_changed", handleUsernameChanged);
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
        socket.off("friend:removed", handleFriendRemoved);
        socket.off("avatar_updated", handleAvatarUpdated);
        socket.off("user_username_changed", handleUsernameChanged);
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
        <div className="flex h-full flex-col items-stretch w-full">

          <h2 className="text-2xl text-center p-3">Social</h2>

          {/* pour changer d'onglet */}
          <div className="flex gap-2 justify-center mb-4">
            <button type="button" className={tabClass("friends")} onClick={() => setActiveTab("friends")}>
              Amis
            </button>
            <button type="button" className={tabClass("chats")} onClick={() => setActiveTab("chats")}>
              Chats
            </button>
          </div>

          {/* afficher l'onglet actif */}
          <div className="flex-1 overflow-hidden w-full">

            {activeTab === "friends" && (
              <FriendSection
                onOpenChat={handleOpenChat}
              />
            )}

            {activeTab === "chats" && (
              <div className="h-full">
                <ChatSection
                  selectedFriend={selectedFriend}
                  onInviteGame={handleInviteGame}
                  incomingGameInvite={incomingGameInvite}
                  onAcceptGameInvite={handleAcceptGameInvite}
                  onDeclineGameInvite={handleDeclineGameInvite}
                  gameActionPending={gameActionPending}
                  invitingFriendId={invitingFriendId}
                  onCancelInvite={handleCancelInvite}
                />
              </div>
            )}

          </div>
        </div>
      </aside>
    </>
  );
}