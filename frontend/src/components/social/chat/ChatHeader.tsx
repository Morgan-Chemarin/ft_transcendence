type ChatHeaderProps = {
  selectedFriendId: number | null;
  isBlockedByMe: boolean;
  onBlock: () => void;
  onUnblock: () => void;
  error: string | null;
};

export function ChatHeader({ selectedFriendId, isBlockedByMe, onBlock, onUnblock, error }: ChatHeaderProps) {
  return (
    <>
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-xl font-semibold">Chat</h2>
        {selectedFriendId && (
          isBlockedByMe ? (
            <button onClick={onUnblock} className="text-xs bg-red-600/20 text-red-400 border border-red-500 rounded px-2 py-1">
              Débloquer l'utilisateur
            </button>
          ) : (
            <button onClick={onBlock} className="text-xs text-gray-400 hover:text-red-400">
              Bloquer
            </button>
          )
        )}
      </div>
      {error && <p className="text-red-400 mb-2">{error}</p>}
    </>
  );
}