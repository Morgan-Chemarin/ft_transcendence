import type { Friend } from "../../../api/friends";

type IncomingInvite = {
  fromUserId: number;
};

type FriendsListProps = {
  friends: Friend[];
  loading?: boolean;
  error?: string | null;

  onInvite?: (friendId: number) => void;
  invitingFriendId?: number | null;
  onOpenChat?: (friendId: number) => void;

  incomingInvite?: IncomingInvite | null;
  onAcceptInvite?: (fromUserId: number) => void;

  onRemove?: (friendId: number) => void;
  onDeclineInvite?: (fromUserId: number) => void;
};

export function FriendsList({
  friends,
  loading = false,
  error = null,
  onInvite,
  invitingFriendId = null,
  onOpenChat,
  incomingInvite = null,
  onAcceptInvite,
  onRemove,
  onDeclineInvite,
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
      {incomingInvite && (
        <div className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-3">
          <p className="text-sm text-emerald-200">
            <span className="font-semibold">{incomingInvite.fromUserId}</span>{" "}
            vous propose une partie.
          </p>
          <div className="mt-2 flex gap-2">

            <button
              type="button"
              onClick={() => onAcceptInvite?.(incomingInvite.fromUserId)}
              className="rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-400"
            >
              Accepter
            </button>

            <button
              type="button"
              onClick={() => onDeclineInvite?.(incomingInvite.fromUserId)}
              className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-400"
            >
              Refuser
            </button>

          </div>
        </div>
      )}

      {friends.length === 0 ? (
        <p className="text-gray-400">Aucun ami pour le moment.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {friends.map((friend) => {
            const isOffline =
              (friend.status ?? "OFFLINE").toUpperCase() === "OFFLINE";
            const isInviting = invitingFriendId === friend.id;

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
                    onClick={() => onOpenChat?.(friend.id)}
                    className="rounded-md bg-white/10 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/20"
                  >
                    Chat
                  </button>

                  {/* proposer match */}
                  <button
                    type="button"
                    disabled={isOffline || isInviting}
                    onClick={() => onInvite?.(friend.id)}
                    className="rounded-md bg-indigo-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-indigo-500/40"
                  >
                    {isInviting ? "Invitation..." : "Proposer un match"}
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
