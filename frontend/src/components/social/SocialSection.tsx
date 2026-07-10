import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getFriends,
  type Friend,
  getPendingFriendRequests,
  type PendingFriendRequest,
  sendFriendRequest,
  acceptFriendRequest,
} from "../../api/friends";
import { AddFriendForm } from "./AddFriendForm";
import { PendingRequestsList } from "./PendingRequestsList";
import { FriendsList } from "./FriendsList";

export function SocialSection(): JSX.Element {
  const { accessToken } = useAuth();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pending, setPending] = useState<PendingFriendRequest[]>([]);
  const [receiverId, setReceiverId] = useState("");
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

  return (
    <div className="w-full max-w-md mt-10">
      <h2 className="text-xl font-semibold mb-3">Amis</h2>

      {message && <p className="text-indigo-300 mb-2">{message}</p>}

      <AddFriendForm
        receiverId={receiverId}
        onReceiverIdChange={setReceiverId}
        onSubmit={onSendRequest}
        disabled={loading}
      />

      <h3 className="text-lg font-medium mb-2">Demandes en attente</h3>
      <PendingRequestsList
        pending={pending}
        onAccept={onAccept}
        loading={loading}
      />

      <FriendsList
        friends={friends}
        loading={loading}
        error={error}
      />
    </div>
  );
}