import { Link } from "react-router-dom";

type ChatHeaderProps = {
  selectedFriendId: number | null;
  friendProfile?: { username: string; avatarUrl: string | null; status?: "ONLINE" | "OFFLINE" } | null;
  isBlockedByMe: boolean;
  onBlock: () => void;
  onUnblock: () => void;
  error: string | null;
};

export function ChatHeader({ selectedFriendId, friendProfile, isBlockedByMe, onBlock, onUnblock, error }: ChatHeaderProps) {
  return (
    <>
      <div className="flex justify-between items-center mb-3 border-b border-white/10 pb-3">
        
        <div className="flex items-center gap-3">
          {friendProfile && selectedFriendId ? (
            <>
              {friendProfile.avatarUrl ? (
                <img
                src={`/users/${selectedFriendId}/avatar?v=${friendProfile.avatarUrl ?? 'default'}`} 
                  alt="Avatar"
                  className="h-10 w-10 rounded-full object-cover" />
              ) : (
                <div className="h-10 w-10 rounded-full bg-gray-600 flex items-center justify-center text-white font-bold">
                  {friendProfile.username}
                </div>
              )}

              <Link
                to={`/profile/${friendProfile.username}`}
                className="text-lg font-semibold text-white hover:underline"
              >
                {friendProfile.username}
              </Link>

              <span className={`h-3 w-3 rounded-full ring-2 ring-slate-900 ${
                  friendProfile.status === "ONLINE" ? "bg-green-500" : "bg-zinc-500"
                }`} />
            </>
          ) : (
            <h2 className="text-xl font-semibold text-white">Chat</h2>
          )}
        </div>
        
        {selectedFriendId && (
          isBlockedByMe ? (
            <button onClick={onUnblock} className="text-xs bg-red-600/20 text-red-400 border border-red-500 rounded px-2 py-1">
              Unblock user
            </button>
          ) : (
            <button onClick={onBlock} className="text-xs text-gray-400 hover:text-red-400">
              Block user
            </button>
          )
        )}

      </div>
      {error && <p className="text-red-400 mb-2">{error}</p>}
    </>
  );
}