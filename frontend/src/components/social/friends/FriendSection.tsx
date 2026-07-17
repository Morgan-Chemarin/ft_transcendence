import { useAuth } from "../../../context/AuthContext";
import { useSocket } from "../../../context/SocketContext";
import { AddFriendForm } from "./AddFriendForm";
import { PendingRequestsList } from "./PendingRequestsList";
import { FriendsList } from "./FriendsList";
import { useFriend } from "../../../hooks/useFriend";

type FriendSectionProps = {
  onOpenChat?: (friendId: number) => void;
  invitingFriendId?: number | null;
};

export function FriendSection({
  onOpenChat,
  invitingFriendId = null,
}: FriendSectionProps): JSX.Element {
  const { accessToken } = useAuth();
  const { socket } = useSocket();

  const {
    friends,
    pending,
    searchQuery,
    setSearchQuery,
    searchResults,
    searching,
    loading,
    error,
    message,
    onSearchUsername,
    onAddFriendById,
    onAccept,
    onReject,
    onRemoveFriend,
  } = useFriend(accessToken, socket);

  return (
    <div className="w-full max-w-md">
      {message && <p className="text-indigo-300 mb-2 text-sm">{message}</p>}
        
      {/* form add friend */}
      <AddFriendForm
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchUsersByUsername={onSearchUsername}
        searchResults={searchResults}
        onAddFriend={onAddFriendById}
        disabled={loading}
        searching={searching}
      />

      {/* pending friend request */}
      <PendingRequestsList
        pending={pending}
        onAccept={onAccept}
        onReject={onReject}
        loading={loading}
      />

      {/* listes des amis */}
      <FriendsList
        friends={friends}
        loading={loading}
        error={error}
        invitingFriendId={invitingFriendId}
        onOpenChat={onOpenChat}
        onRemove={onRemoveFriend}
      />
        
  const navigate = useNavigate();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pending, setPending] = useState<PendingFriendRequest[]>([]);
  const [receiverId, setReceiverId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [invitingFriendId, setInvitingFriendId] = useState<number | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<IncomingInvite | null>(null);

  const refreshAll = async () => {
    if (!accessToken) return;

    try {
      const [friendsData, pendingData] = await Promise.all([
        getFriends(accessToken),
        getPendingFriendRequests(accessToken),
      ]);
      setFriends(friendsData);
      setPending(pendingData);
      setError(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erreur chargement";
      setError(msg);
      throw e;
    }
  };

  //! load initial friendlist
  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    refreshAll()
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Erreur");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  //! socker listener for game invite
  useEffect(() => {
    if (!socket) return;

    socket.on("game_invitation", (data: any) => {
      console.log("[WS] game_invitation reçu:", data);
      setIncomingInvite({
        fromUserId: data.fromUserId,
      });
    });

    socket.on("game_start", (data: any) => {
      console.log("[WS] game_start reçu, gameId:", data.gameId);
      setInvitingFriendId(null);
      setIncomingInvite(null);
      // Mark this as a fresh game start so GamePage skips its reconnect reload.
      sessionStorage.setItem("fresh_game", String(data.gameId));
      // Pass whiteId so the game page knows which side we play.
      navigate(`/game/${data.gameId}`, { state: { whiteId: data.whiteId } });
    });

    // The invited friend declined: stop showing "inviting…" and let us know.
    socket.on("invitation_declined", (data: any) => {
      console.log("[WS] invitation_declined reçu:", data);
      setInvitingFriendId(null);
      setMessage("Invitation refusée");
    });

    socket.on("error", (error: any) => {
      console.error("[WS] Erreur:", error);
      setInvitingFriendId(null);
      setMessage(error?.message || "Erreur websocket");
    });

    return () => {
      socket.off("game_invitation");
      socket.off("game_start");
      socket.off("invitation_declined");
      socket.off("error");
    };
  }, [socket, navigate]);

  //! handler friend request
  const onSendRequest = async () => {
    if (!accessToken) return;

    const id = Number(receiverId);
    if (!Number.isFinite(id) || id <= 0) {
      setMessage("ID invalide.");
      return;
    }

    try {
      setMessage(null);
      await sendFriendRequest(accessToken, id);
      setMessage("Demande envoyée.");
      setReceiverId("");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erreur envoi demande");
    }
  };

  const onAccept = async (requesterId: number) => {
    if (!accessToken) return;

    try {
      setMessage(null);
      setError(null);
      await acceptFriendRequest(accessToken, requesterId);
      await refreshAll();
      setMessage("Demande acceptée.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erreur acceptation";
      setError(msg);
      setMessage(null);
    }
  };

  //! handler game invite
  const handleInvite = (friendId: number) => {
    if (!socket) {
      setMessage("Connexion websocket non disponible");
      return;
    }
    console.log("[UI] Envoi invite_game pour friendId:", friendId);
    setInvitingFriendId(friendId);
    socket.emit("invite_game", { opponentId: friendId });
  };

  const handleAcceptInvite = (fromUserId: number) => {
    if (!socket) {
      setMessage("Connexion websocket non disponible");
      return;
    }
    console.log("[UI] Envoi accept_game pour userId:", fromUserId);
    socket.emit("accept_game", { opponentId: fromUserId });
  };

  const handleDeclineInvite = (fromUserId: number) => {
    if (!socket) {
      setMessage("Connexion websocket non disponible");
      return;
    }
    console.log("[UI] Envoi decline_game pour userId:", fromUserId);
    socket.emit("decline_game", { requesterId: fromUserId });
    setIncomingInvite(null);
  };

  return (
    <div className="w-full max-w-md">
      {message && <p className="text-indigo-300 mb-2">{message}</p>}

      {view === "friends" && (
        <>
          <h2 className="text-xl font-semibold mb-3">Amis</h2>

          <AddFriendForm
            receiverId={receiverId}
            onReceiverIdChange={setReceiverId}
            onSubmit={onSendRequest}
            disabled={loading}
          />

          <FriendsList
            friends={friends}
            loading={loading}
            error={error}
            onInvite={handleInvite}
            invitingFriendId={invitingFriendId}
            onOpenChat={onOpenChat}
            incomingInvite={incomingInvite}
            onAcceptInvite={handleAcceptInvite}
            onDeclineInvite={handleDeclineInvite}
          />
        </>
      )}

      {view === "requests" && (
        <>
          <h2 className="text-xl font-semibold mb-3">Demandes en attente</h2>
          <PendingRequestsList
            pending={pending}
            onAccept={onAccept}
            loading={loading}
          />
        </>
      )}
    </div>
  );
}