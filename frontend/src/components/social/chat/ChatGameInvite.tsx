import type { GameInvitation } from "../social.types";

type ChatGameInviteProps = {
  invitation: GameInvitation | null;
  gameActionPending: boolean;
  onAccept: () => void;
  onDecline: () => void;
};

export function ChatGameInvite({ invitation, gameActionPending, onAccept, onDecline }: ChatGameInviteProps) {
  if (!invitation) return null;

  return (
    <div className="mt-4 rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-3">
      <p className="text-sm text-emerald-100">
        <span className="font-semibold">{invitation.fromUsername}</span> vous propose une partie.
      </p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          disabled={gameActionPending}
          onClick={onAccept}
          className="rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-500/40"
        >
          {gameActionPending ? "Connexion..." : "Accepter"}
        </button>
        <button
          type="button"
          disabled={gameActionPending}
          onClick={onDecline}
          className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-400 disabled:cursor-not-allowed disabled:bg-red-500/40"
        >
          Refuser
        </button>
      </div>
    </div>
  );
}