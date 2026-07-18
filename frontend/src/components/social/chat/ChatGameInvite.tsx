import type { GameInvitation } from "../social.types";

type ChatGameInviteProps = {
  invitation: GameInvitation | null;
  gameActionPending: boolean;
  onAccept: () => void;
  onDecline: () => void;
};

export function ChatGameInvite({ invitation, gameActionPending, onAccept, onDecline }: ChatGameInviteProps) {
  if (!invitation) return null;

  const timeControl =
    typeof invitation.initialTimeSecs === "number"
      ? `${Math.floor(invitation.initialTimeSecs / 60)}+${Math.round((invitation.incrementMs ?? 0) / 1000)}`
      : null;

  return (
    <div className="mt-4 rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-3">
      <p className="text-sm text-emerald-100">
        <span className="font-semibold">{invitation.fromUsername}</span> invites you to a game
        {timeControl ? ` (${timeControl})` : ""}.
      </p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          disabled={gameActionPending}
          onClick={onAccept}
          className="rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-500/40"
        >
          {gameActionPending ? "Connecting..." : "Accept"}
        </button>
        <button
          type="button"
          disabled={gameActionPending}
          onClick={onDecline}
          className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-400 disabled:cursor-not-allowed disabled:bg-red-500/40"
        >
          Decline
        </button>
      </div>
    </div>
  );
}