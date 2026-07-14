import type { PendingFriendRequest } from "../../../api/friends";

type PendingRequestsListProps = {
  pending: PendingFriendRequest[];
  onAccept: (requesterId: number) => void;
  loading?: boolean;
};

export function PendingRequestsList({
  pending,
  onAccept,
  loading = false,
}: PendingRequestsListProps): JSX.Element {
  if (loading) {
    return <p className="text-gray-400">Chargement des demandes...</p>;
  }

  if (pending.length === 0) {
    return <p className="text-gray-400 mb-4">Aucune demande en attente.</p>;
  }

  return (
    <ul className="flex flex-col gap-2 mb-4">
      {pending.map((req) => (
        <li
          key={req.requesterId}
          className="flex items-center justify-between bg-white/5 rounded-lg px-4 py-3"
        >
          <div className="flex flex-col">
            <span>{req.username}</span>
            {req.status && (
              <span className="text-xs text-gray-400">{req.status}</span>
            )}
          </div>

          <button
            onClick={() => onAccept(req.requesterId)}
            className="px-3 py-1 rounded bg-green-600 hover:bg-green-500"
          >
            Accepter
          </button>
        </li>
      ))}
    </ul>
  );
}
