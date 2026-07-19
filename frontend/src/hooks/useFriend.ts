import { useState, useEffect } from "react";
import {
  getFriends,
  getPendingFriendRequests,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  removeFriend,
  searchUsersByUsername,
  type Friend,
  type PendingFriendRequest,
  type SearchedUser,
} from "../api/friends";
import { useToast } from "../lib/toast";

export function useFriend(accessToken: string | null, socket: any) {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pending, setPending] = useState<PendingFriendRequest[]>([]);

  // recherche d'utilisateur pour ajouter un ami
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchedUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

const { showToast } = useToast();

  const refreshAll = async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);

    try {
      const [friendsData, pendingData] = await Promise.all([
        getFriends(accessToken),
        getPendingFriendRequests(accessToken),
      ]);
      setFriends(friendsData);
      setPending(pendingData);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Erreur lors du chargement des données."
      );
      showToast(message);
    } finally {
      setLoading(false);
    }
  };

  //! load initial friendlist
  useEffect(() => {
    if (accessToken) {
      refreshAll();
    }
  }, [accessToken]);

  //! socker listener for game invite
  useEffect(() => {
    if (!socket) return;

    const handleStatusChange = (data: { userId: number; status: string }) => {
      setFriends((prevFriends) =>
        prevFriends.map((f) =>
          f.id === data.userId ? { ...f, status: data.status } : f
        )
      );
    };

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

    const handleAvatarUpdated = (data: { userId: number; avatarUrl: string }) => {
      setFriends((prevFriends) =>
        prevFriends.map((f) =>
          f.id === data.userId ? { ...f, avatarUrl: data.avatarUrl } : f
        )
      );
    };

    const handleUsernameChanged = (data: { userId: number; username: string }) => {
      setFriends((prevFriends) =>
        prevFriends.map((f) =>
          f.id === data.userId ? { ...f, username: data.username } : f
        )
      );
    };

    socket.on("user_status_changed", handleStatusChange);
    socket.on("friend_request:new", handleFriendRequestNew);
    socket.on("friend_request:accepted", handleFriendRequestAccepted);
    socket.on("friend_request:rejected", handleFriendRequestRejected);
    socket.on("friend:removed", handleFriendRemoved);
    socket.on("avatar_updated", handleAvatarUpdated);
    socket.on("user_username_changed", handleUsernameChanged);

    return () => {
      socket.off("user_status_changed", handleStatusChange);

      socket.off("friend_request:new", handleFriendRequestNew);
      socket.off("friend_request:accepted", handleFriendRequestAccepted);
      socket.off("friend_request:rejected", handleFriendRequestRejected);
      socket.off("friend:removed", handleFriendRemoved);
      socket.off("avatar_updated", handleAvatarUpdated);
      socket.off("user_username_changed", handleUsernameChanged);
    };
  }, [socket, accessToken]);

  // action
  const onSearchUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !searchQuery.trim()) return;

    setSearching(true);
    setError(null);

    try {
      const results = await searchUsersByUsername(accessToken, searchQuery);
      setSearchResults(results);
      if (results.length === 0) {
        //?
        setMessage("Aucun utilisateur trouvé.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la recherche"
      );
      showToast(message);
    } finally {
      setSearching(false);
    }
  };

  //! handler friend request
  const onAddFriendById = async (userId: number) => {
    if (!accessToken) return;

    try {
      setMessage(null);
      setError(null);
      await sendFriendRequest(accessToken, userId);
      await refreshAll();
      setMessage("Demande d'ami envoyée.");

      setSearchQuery("");
      setSearchResults([]);
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Erreur d'envoi de la demande";
      setError(msg);
      showToast(msg);
      setMessage(null);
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
      showToast(msg);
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
      showToast(msg);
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
      showToast(msg);
      setMessage(null);
    }
  };

  return {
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
  };
}
