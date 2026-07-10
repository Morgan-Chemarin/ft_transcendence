import type { Friend } from "../../api/friends";

type IncomingInvite = {
  fromUserId: number;
  fromUsername: string;
};

type FriendsListProps = {
  friends: Friend[];
  loading?: boolean;
  error?: string | null;

  onInvite?: (friendId: number) => void;
  invitingFriendId?: number | null;

  incomingInvite?: IncomingInvite | null;
  onAcceptInvite?: (fromUserId: number) => void;
};

export function FriendsList({
  friends,
  loading = false,
  error = null,
  onInvite,
  invitingFriendId = null,
  incomingInvite = null,
  onAcceptInvite,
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
            <span className="font-semibold">{incomingInvite.fromUsername}</span>{" "}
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

                <button
                  type="button"
                  disabled={isOffline || isInviting}
                  onClick={() => onInvite?.(friend.id)}
                  className="rounded-md bg-indigo-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-indigo-500/40"
                >
                  {isInviting ? "Invitation..." : "Proposer un match"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}