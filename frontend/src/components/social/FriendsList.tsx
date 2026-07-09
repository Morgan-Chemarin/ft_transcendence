import type { Friend } from "../../api/friends";

type FriendsListProps = {
  friends: Friend[];
  loading?: boolean;
  error?: string | null;
};

export function FriendsList({
  friends,
  loading = false,
  error = null,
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
  );
}