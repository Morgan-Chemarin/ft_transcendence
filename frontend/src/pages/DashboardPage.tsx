import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getFriends,
  type Friend,
  getPendingFriendRequests,
  type PendingFriendRequest,
  sendFriendRequest,
  acceptFriendRequest,
} from "../api/friends";


export function DashboardPage(): JSX.Element {
  const { accessToken } = useAuth();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pending, setPending] = useState<PendingFriendRequest[]>([]);
  const [receiverId, setReceiverId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const refreshAll = async () => {
    if (!accessToken) return;
    const [friendsData, pendingData] = await Promise.all([
      getFriends(accessToken),
      getPendingFriendRequests(accessToken),
    ]);
    setFriends(friendsData);
    setPending(pendingData);
  };

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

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
      await acceptFriendRequest(accessToken, requesterId);
      await refreshAll();
      setMessage("Demande acceptée.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erreur acceptation");
    }
  };

  return (
    <div className="min-h-screen flex flex-col  items-center px-4 sm:px-6">
      <h1 className="pt-6 md:pt-12 text-3xl md:text-5xl font-bold text-center">Transcendence</h1>

      <p className="mt-3 text-lg text-gray-400 text-center">
        <span className="text-white font-semibold">Play beyond the </span>
        <span className="text-indigo-400 font-semibold">Blindsport</span>
      </p>

      <div className="flex items-center gap-4 mt-6">
        <button
          className="w-full max-w-md p-6 bg-white/5 hover:bg-white/10 rounded-lg shadow-md cursor-pointer text-left"
        >
          <div className="text-xl font-semibold">Mode Solo</div>
          <div className="text-sm text-gray-400 mt-1">Entraînez-vous contre l'IA ou le chrono</div>
        </button>

        <button
          className="w-full max-w-md p-6 bg-white/5 hover:bg-white/10 rounded-lg shadow-md cursor-pointer text-left"
        >
          <div className="text-xl font-semibold">Multijoueur</div>
          <div className="text-sm text-gray-400 mt-1">Jouez avec vos amis en ligne</div>
        </button>
      </div>

      <div className="w-full max-w-md mt-10">
        <h2 className="text-xl font-semibold mb-3">Amis</h2>

        {loading && <p className="text-gray-400">Chargement...</p>}
        {error && <p className="text-red-400">{error}</p>}
        {message && <p className="text-indigo-300 mb-2">{message}</p>}

        <div className="flex gap-2 mb-4">
          <input
            type="number"
            min={1}
            value={receiverId}
            onChange={(e) => setReceiverId(e.target.value)}
            placeholder="ID utilisateur"
            className="flex-1 rounded-lg px-3 py-2 bg-white/10 border border-white/20"
          />
          <button
            onClick={onSendRequest}
            className="px-3 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400"
          >
            Envoyer demande
          </button>
        </div>

        <h3 className="text-lg font-medium mb-2">Demandes en attente</h3>
        {pending.length === 0 ? (
          <p className="text-gray-400 mb-4">Aucune demande en attente.</p>
        ) : (
          <ul className="flex flex-col gap-2 mb-4">
            {pending.map((req) => (
              <li
                key={req.requesterId}
                className="flex items-center justify-between bg-white/5 rounded-lg px-4 py-3"
              >
                <span>{req.username}</span>
                <button
                  onClick={() => onAccept(req.requesterId)}
                  className="px-3 py-1 rounded bg-green-600 hover:bg-green-500"
                >
                  Accepter
                </button>
              </li>
            ))}
          </ul>
        )}

        {!loading && !error && (
          friends.length === 0 ? (
            <p className="text-gray-400">Aucun ami pour le moment.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {friends.map((friend) => (
                <li
                  key={friend.id}
                  className="flex items-center justify-between bg-white/5 rounded-lg px-4 py-3"
                >
                  <span>{friend.username}</span>
                  <span className="text-sm text-gray-400">{friend.status ?? "OFFLINE"}</span>
                </li>
              ))}
            </ul>
          )
        )}
      </div>
    </div>
  );
}