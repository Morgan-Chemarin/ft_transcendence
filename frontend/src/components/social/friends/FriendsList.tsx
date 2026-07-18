import type { Friend } from "../../../api/friends";

type FriendsListProps = {
  friends: Friend[];
  loading?: boolean;
  error?: string | null;

  onOpenChat?: (friend: { id: number; username: string; avatarUrl: string | null }) => void;
  onRemove?: (friendId: number) => void;
};

export function FriendsList({
  friends,
  loading = false,
  error = null,
  onOpenChat,
  onRemove,
}: FriendsListProps): JSX.Element {
  if (loading) {
    return <p className="text-gray-400">Chargement...</p>;
  }

  if (error) {
    return <p className="text-red-400">{error}</p>;
  }

  if (friends.length === 0) {
    return <p className="text-gray-400">Aucun ami pour le moment.</p>;
  }

  return (
    <div className="flex flex-col gap-3">

      {friends.length === 0 ? (
        <p className="text-gray-400">Aucun ami pour le moment.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {friends.map((friend) => {

            return (
              <li
                key={friend.id}
                className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-3"
              >
                <div className="flex flex-col">
                  <span>{friend.username}</span>
                  <span className="text-sm text-gray-400">
                    {friend.status ?? "OFFLINE"}
                  </span>
                </div>

                {/* ouvrir chat */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenChat({ 
                      id: friend.id, 
                      username: friend.username, 
                      avatarUrl: friend.avatarUrl 
                    })}
                    className="rounded-md bg-white/10 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/20"
                  >
                    Chat
                  </button>

                  {/* supprimer ami */}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => onRemove?.(friend.id)}
                    className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-400"
                  >
                    Supprimer
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
