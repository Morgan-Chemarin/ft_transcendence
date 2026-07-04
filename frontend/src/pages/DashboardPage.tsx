import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

interface Friend {
  id: number;
  username: string;
  avatarUrl?: string;
  status: 'ONLINE' | 'OFFLINE' | 'IN_GAME';
}

interface PendingRequest {
  id: number;
  requester: Friend;
}

interface GameInvitation {
  fromUserId: number;
  fromUsername: string;
}

interface User {
  id: number;
  username: string;
  avatarUrl?: string;
}

export function DashboardPage(): JSX.Element {
  const { user, accessToken } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();

  const [friends, setFriends] = useState<Friend[]>([]);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invitations, setInvitations] = useState<GameInvitation[]>([]);
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  // Charger amis et demandes
  const loadFriendsData = async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);

    try {
      const [friendsRes, pendingRes] = await Promise.all([
        fetch('/users/friends', {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        fetch('/users/friends/pending', {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
      ]);

      if (!friendsRes.ok || !pendingRes.ok) throw new Error('Failed to load data');

      const friendsData = await friendsRes.json();
      const pendingData = await pendingRes.json();

      setFriends(friendsData || []);
      setPending(pendingData || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  // Rechercher des utilisateurs
  const handleSearchUser = async (query: string) => {
    setSearchInput(query);

    if (query.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    setSearching(true);

    try {
      const res = await fetch(`/users/search?q=${encodeURIComponent(query)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!res.ok) throw new Error('Erreur de recherche');

      const data = await res.json();
      setSearchResults(data || []);
    } catch (err) {
      console.error('Erreur lors de la recherche:', err);
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  // Ajouter ami
  const handleAddFriend = async (receiverId: number) => {
    if (!accessToken) return;

    try {
      const res = await fetch('/users/friends/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ receiverId }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Erreur lors de l\'ajout');
      }

      alert('Demande envoyée !');
      setSearchInput('');
      setSearchResults([]);
      setShowSearch(false);
      loadFriendsData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    }
  };

  // Accepter demande
  const handleAcceptRequest = async (requesterId: number) => {
    if (!accessToken) return;

    try {
      const res = await fetch(`/users/friends/accept/${requesterId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!res.ok) throw new Error('Erreur');
      loadFriendsData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    }
  };

  // Refuser demande
  const handleRejectRequest = async (requesterId: number) => {
    if (!accessToken) return;

    try {
      const res = await fetch(`/users/friends/reject/${requesterId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!res.ok) throw new Error('Erreur');
      loadFriendsData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    }
  };

  // Supprimer ami
  const handleRemoveFriend = async (friendId: number) => {
    if (!accessToken || !confirm('Confirmer la suppression ?')) return;

    try {
      const res = await fetch(`/users/friends/${friendId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!res.ok) throw new Error('Erreur');
      loadFriendsData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    }
  };

  // Proposer match
  const handleChallengePlayer = (friendId: number) => {
    if (!socket) return;
    socket.emit('invite_game', { opponentId: friendId });
  };

  // Accepter invitation match
  const handleAcceptChallenge = (opponentId: number) => {
    if (!socket) return;
    socket.emit('accept_game', { opponentId });
    setInvitations((prev) => prev.filter((inv) => inv.fromUserId !== opponentId));
  };

  // Refuser invitation
  const handleRejectChallenge = (opponentId: number) => {
    setInvitations((prev) => prev.filter((inv) => inv.fromUserId !== opponentId));
  };

  // WebSocket: Recevoir invitation de match
  useEffect(() => {
    if (!socket) return;

    const handleGameInvitation = (data: { fromUserId: number; fromUsername?: string }) => {
      setInvitations((prev) => [
        ...prev,
        {
          fromUserId: data.fromUserId,
          fromUsername: data.fromUsername || `User ${data.fromUserId}`,
        },
      ]);
    };

    const handleGameStart = () => {
      navigate('/game');
    };

    socket.on('game_invitation', handleGameInvitation);
    socket.on('game_start', handleGameStart);

    return () => {
      socket.off('game_invitation', handleGameInvitation);
      socket.off('game_start', handleGameStart);
    };
  }, [socket, navigate]);

  // Charger au montage
  useEffect(() => {
    loadFriendsData();
  }, [accessToken]);

  
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      {/* Header */}
      <section className="rounded-2xl bg-slate-800 p-8 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">Dashboard</h1>
            <p className="mt-2 text-slate-300">
              Bienvenue {user?.username ? `, ${user.username}` : ""}.
            </p>
          </div>
          <button
            onClick={() => setShowSearch(!showSearch)}
            className="rounded-lg bg-cyan-600 px-4 py-2 text-white transition hover:bg-cyan-500"
          >
            ➕ Ajouter un ami
          </button>
        </div>
      </section>

      {error && (
        <div className="rounded-lg bg-red-900 p-4 text-red-200">
          {error}
          <button
            onClick={() => setError(null)}
            className="ml-2 text-xs underline"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Barre de recherche */}
      {showSearch && (
        <section className="rounded-2xl bg-slate-800 p-6">
          <h2 className="mb-4 text-xl font-bold text-white">Rechercher un utilisateur</h2>

          <input
            type="text"
            placeholder="Entrez le nom d'utilisateur..."
            value={searchInput}
            onChange={(e) => handleSearchUser(e.target.value)}
            className="w-full rounded-lg bg-slate-700 px-4 py-2 text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-cyan-500"
          />

          {searching && <p className="mt-3 text-slate-400">Recherche...</p>}

          {searchResults.length > 0 && (
            <div className="mt-4 space-y-2">
              {searchResults.map((result) => (
                <div
                  key={result.id}
                  className="flex items-center justify-between rounded-lg bg-slate-700 p-4"
                >
                  <div className="flex items-center gap-3">
                    {result.avatarUrl && (
                      <img
                        src={result.avatarUrl}
                        alt={result.username}
                        className="h-10 w-10 rounded-full"
                      />
                    )}
                    <span className="text-white">{result.username}</span>
                  </div>
                  <button
                    onClick={() => handleAddFriend(result.id)}
                    className="rounded bg-green-600 px-4 py-2 text-sm text-white transition hover:bg-green-500"
                  >
                    + Ajouter
                  </button>
                </div>
              ))}
            </div>
          )}

          {searchInput.length >= 2 && searchResults.length === 0 && !searching && (
            <p className="mt-3 text-slate-400">Aucun utilisateur trouvé</p>
          )}

          {searchInput.length < 2 && (
            <p className="mt-3 text-slate-400 text-sm">
              Entrez au moins 2 caractères pour rechercher
            </p>
          )}
        </section>
      )}

      {/* Invitations en attente */}
      {invitations.length > 0 && (
        <section className="rounded-2xl bg-amber-900/30 p-6">
          <h2 className="text-xl font-bold text-amber-300">
            🎮 Invitations ({invitations.length})
          </h2>
          <div className="mt-4 space-y-3">
            {invitations.map((inv) => (
              <div
                key={inv.fromUserId}
                className="flex items-center justify-between rounded-lg bg-slate-700 p-4"
              >
                <span className="text-white">{inv.fromUsername} vous challenge !</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleAcceptChallenge(inv.fromUserId)}
                    className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-500"
                  >
                    Accepter
                  </button>
                  <button
                    onClick={() => handleRejectChallenge(inv.fromUserId)}
                    className="rounded bg-red-600 px-4 py-2 text-white hover:bg-red-500"
                  >
                    Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Demandes d'amis en attente */}
      {pending.length > 0 && (
        <section className="rounded-2xl bg-slate-800 p-6">
          <h2 className="text-xl font-bold text-white">
            Demandes d'amis ({pending.length})
          </h2>
          <div className="mt-4 space-y-3">
            {pending.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between rounded-lg bg-slate-700 p-4"
              >
                <div className="flex items-center gap-3">
                  {req.requester.avatarUrl && (
                    <img
                      src={req.requester.avatarUrl}
                      alt={req.requester.username}
                      className="h-10 w-10 rounded-full"
                    />
                  )}
                  <span className="text-white">{req.requester.username}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleAcceptRequest(req.requester.id)}
                    className="rounded bg-green-600 px-3 py-1 text-sm text-white hover:bg-green-500"
                  >
                    ✓ Accepter
                  </button>
                  <button
                    onClick={() => handleRejectRequest(req.requester.id)}
                    className="rounded bg-red-600 px-3 py-1 text-sm text-white hover:bg-red-500"
                  >
                    ✕ Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Liste d'amis */}
      <section className="rounded-2xl bg-slate-800 p-6">
        <h2 className="text-xl font-bold text-white">Amis ({friends.length})</h2>

        {loading ? (
          <p className="mt-4 text-slate-400">Chargement...</p>
        ) : friends.length === 0 ? (
          <p className="mt-4 text-slate-400">Aucun ami pour le moment</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {friends.map((friend) => (
              <div
                key={friend.id}
                className="flex flex-col gap-3 rounded-lg bg-slate-700 p-4"
              >
                <div className="flex items-center gap-3">
                  {friend.avatarUrl && (
                    <img
                      src={friend.avatarUrl}
                      alt={friend.username}
                      className="h-12 w-12 rounded-full"
                    />
                  )}
                  <div>
                    <p className="font-semibold text-white">{friend.username}</p>
                    <p className={`text-sm ${
                      friend.status === 'ONLINE'
                        ? 'text-green-400'
                        : friend.status === 'IN_GAME'
                        ? 'text-yellow-400'
                        : 'text-gray-400'
                    }`}>
                      {friend.status === 'ONLINE' ? '🟢 En ligne' : 
                       friend.status === 'IN_GAME' ? '🎮 En jeu' : '⚫ Hors ligne'}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => handleChallengePlayer(friend.id)}
                    disabled={friend.status !== 'ONLINE'}
                    className="flex-1 rounded bg-cyan-600 px-3 py-2 text-sm text-white disabled:opacity-50 hover:bg-cyan-500"
                  >
                    Challenger
                  </button>
                  <button
                    onClick={() => handleRemoveFriend(friend.id)}
                    className="rounded bg-red-600 px-2 py-2 text-sm text-white hover:bg-red-500"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quick actions */}
      <section className="grid gap-4 md:grid-cols-3">
        <button
          onClick={() => navigate('/game')}
          className="rounded-xl bg-cyan-600 px-4 py-3 font-semibold text-white transition hover:bg-cyan-500"
        >
          🎮 Jouer
        </button>
        <button
          onClick={() => navigate('/profile')}
          className="rounded-xl bg-purple-600 px-4 py-3 font-semibold text-white transition hover:bg-purple-500"
        >
          👤 Profil
        </button>
        <button
          onClick={() => navigate('/leaderboard')}
          className="rounded-xl bg-amber-600 px-4 py-3 font-semibold text-white transition hover:bg-amber-500"
        >
          🏆 Classement
        </button>
      </section>
    </div>
  );
}