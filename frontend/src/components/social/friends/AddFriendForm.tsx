type AddFriendFormProps = {
  receiverId: string;
  onReceiverIdChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
};

export function AddFriendForm({
  receiverId,
  onReceiverIdChange,
  onSubmit,
  disabled = false,
}: AddFriendFormProps): JSX.Element {
  return (
    <div className="flex gap-2 mb-4">
      <input
        type="number"
        min={1}
        value={receiverId}
        onChange={(e) => onReceiverIdChange(e.target.value)}
        placeholder="ID utilisateur"
        className="flex-1 rounded-lg px-3 py-2 bg-white/10 border border-white/20"
        disabled={disabled}
      />
      <button
        onClick={onSubmit}
        disabled={disabled}
        className="px-3 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Envoyer demande
      </button>
    </div>
  );
}