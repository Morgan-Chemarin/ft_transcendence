import type { Friend } from "../../../api/friends";

type FriendsListProps = {
  friends: Friend[];
  loading?: boolean;
  error?: string | null;

  onOpenChat?: (friend: { id: number; username: string; avatarUrl: string | null; status: "ONLINE" | "OFFLINE" }) => void;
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
    return <p className="text-tavern-gold-light">Loading...</p>;
  }

  if (error) {
    return <p className="text-tavern-danger-light">{error}</p>;
  }

  if (friends.length === 0) {
    return <p className="text-tavern-gold-light">No friends for the moment.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {friends.map((friend) => {

          return (
            <li
              key={friend.id}
              className="flex items-center justify-between rounded-lg bg-tavern-ink/40 px-4 py-3"
            >
              <div className="flex flex-col">
                <span>{friend.username}</span>
                <span className="text-sm text-tavern-gold-light">
                  {friend.status ?? "OFFLINE"}
                </span>
              </div>

              {/* ouvrir chat */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenChat?.({
                    id: friend.id,
                    username: friend.username,
                    avatarUrl: friend.avatarUrl,
                    status: friend.status
                  })}
                  className="rounded-md bg-tavern-ink/60 px-3 py-1.5 text-sm font-medium text-tavern-cream hover:bg-tavern-ink"
                >
                  Chat
                </button>

                {/* supprimer ami */}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => onRemove?.(friend.id)}
                  className="rounded-md bg-tavern-danger px-3 py-1.5 text-sm font-medium text-tavern-cream hover:bg-tavern-danger-light"
                >
                  Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
