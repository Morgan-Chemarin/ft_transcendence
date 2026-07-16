import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { useSocket } from "../../../context/SocketContext";
import {
  getFriends,
  type Friend,
  getPendingFriendRequests,
  type PendingFriendRequest,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  removeFriend,
  searchUsersByUsername,
  type SearchedUser,
} from "../../../api/friends";
import { AddFriendForm } from "./AddFriendForm";
import { PendingRequestsList } from "./PendingRequestsList";
import { FriendsList } from "./FriendsList";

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

  const [friends, setFriends] = useState<Friend[]>([]);
  const [pending, setPending] = useState<PendingFriendRequest[]>([]);
  
  // recherche d'utilisateur pour ajouter un ami
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchedUser[]>([]);
  const [searching, setSearching] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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

    socket.on("connect", () => {
      console.log("WS connected", socket.id);
    });

    const handleFriendRequestNew = (data: any) => {
      console.log("friend_request:new", data);
      refreshAll();
    };

    const handleFriendRequestAccepted = (data: any) => {
      console.log("friend_request:accepted", data);
      refreshAll();
    };

    const handleFriendRequestRejected = (data: any) => {
      console.log("friend_request:rejected", data);
      refreshAll();
    };

    const handleFriendRemoved = (data: any) => {
      console.log("friend:removed", data);
      refreshAll();
    };

    socket.on("friend_request:new", handleFriendRequestNew);
    socket.on("friend_request:accepted", handleFriendRequestAccepted);
    socket.on("friend_request:rejected", handleFriendRequestRejected);
    socket.on("friend:removed", handleFriendRemoved);

    return () => {
      socket.off("connect");
      
      socket.off("friend_request:new", handleFriendRequestNew);
      socket.off("friend_request:accepted", handleFriendRequestAccepted);
      socket.off("friend_request:rejected", handleFriendRequestRejected);
      socket.off("friend:removed", handleFriendRemoved);
    };
  }, [socket]);

  const onSearchUsername = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!accessToken || !searchQuery.trim()) return;

    setSearching(true);
    setMessage(null);
    setError(null);

    try {
      const results = await searchUsersByUsername(accessToken, searchQuery);
      setSearchResults(results);
      if (results.length === 0) {
        setMessage("Aucun utilisateur trouvé.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la recherche");
    } finally {
      setSearching(false);
    }
  };

  //! handler friend request
  const onAddFriendById = async (userId: number) => {
    if (!accessToken) return;

    try {
      setMessage(null);
      await sendFriendRequest(accessToken, userId);
      setMessage("Demande d'ami envoyée avec succès !");
      
      // pour reset la query quand on ajoute un ami
      setSearchResults([]);
      setSearchQuery("");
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
  
  // reject friends request
  const onReject = async (requesterId: number) => {
    if (!accessToken) return;

    try {
      setMessage(null);
      setError(null);
      await rejectFriendRequest(accessToken, requesterId);
      await refreshAll();
      setMessage("Demande refusée.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erreur refus demande";
      setError(msg);
      setMessage(null);
    }
  };

  // remove friends
  const onRemoveFriend = async (friendId: number) => {
    if (!accessToken) return;

    try {
      setMessage(null);
      setError(null);
      await removeFriend(accessToken, friendId);
      await refreshAll();
      setMessage("Ami supprimé.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erreur suppression ami";
      setError(msg);
      setMessage(null);
    }
  };

  return (
    <div className="w-full max-w-md">
      {message && <p className="text-indigo-300 mb-2">{message}</p>}

        <AddFriendForm
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onSearchUsersByUsername={onSearchUsername}
          searchResults={searchResults}
          onAddFriend={onAddFriendById}
          disabled={loading}
          searching={searching}
        />

        <PendingRequestsList
          pending={pending}
          onAccept={onAccept}
          onReject={onReject}
          loading={loading}
        />

        <FriendsList
          friends={friends}
          loading={loading}
          error={error}
          invitingFriendId={invitingFriendId}
          onOpenChat={onOpenChat}
          onRemove={onRemoveFriend}
        />
        
    </div>
  );
}