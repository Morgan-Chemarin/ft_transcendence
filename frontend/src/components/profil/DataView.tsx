import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { uploadAvatar } from "../../api/profile";
import type { MyProfile } from "../../api/profile";
import type { Friend } from "../../api/friends";
import { showToast } from "../../lib/toast";

export function DataView({
  profile,
  avatarUrl,
  friends,
  accessToken,
  onAvatarChange,
  onAvatarUploaded,
}: {
  profile: MyProfile;
  avatarUrl: string | null;
  friends: Friend[];
  accessToken: string | null;
  onAvatarChange: () => void;
  onAvatarUploaded: (avatarUrl: string) => void;
}): JSX.Element {
  const [uploading, setUploading] = useState(false);
  const navigate = useNavigate();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // Reset so selecting the same file again re-triggers.
    if (!file || !accessToken) return;

    const MAX_SIZE_MO = 1;
    const fileSizeInMo = file.size / (1024 * 1024);

    if (fileSizeInMo > MAX_SIZE_MO) {
      showToast(`File is too big (Max ${MAX_SIZE_MO} Mo).`, "error");
      return;
    }

    setUploading(true);
    try {
      const updatedUser = await uploadAvatar(file, accessToken);
      onAvatarChange();
      if (updatedUser?.avatarUrl) {
        onAvatarUploaded(updatedUser.avatarUrl);
      }
      showToast("Avatar updated.", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Image upload failed.";
      showToast(msg, "error");
    } finally {
      setUploading(false);
    }
  };

  // Match history: finished PvP games only (bot games — where the opponent is
  // ourselves — are excluded).
  const matches = [
    ...profile.gamesAsWhite.map((g) => ({
      id: g.id,
      createdAt: g.createdAt,
      moves: g.moves.length,
      opponentId: g.blackId ?? null,
      opponentName: g.black?.username ?? null,
      outcome:
        g.result === "DRAW" ? "Draw" : g.result === "WHITE_WIN" ? "Win" : "Loss",
      finished: g.result !== "ONGOING",
    })),
    ...profile.gamesAsBlack.map((g) => ({
      id: g.id,
      createdAt: g.createdAt,
      moves: g.moves.length,
      opponentId: g.whiteId ?? null,
      opponentName: g.white?.username ?? null,
      outcome:
        g.result === "DRAW" ? "Draw" : g.result === "BLACK_WIN" ? "Win" : "Loss",
      finished: g.result !== "ONGOING",
    })),
  ]
    .filter((m) => m.finished && m.opponentId !== null && m.opponentId !== profile.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const wins = matches.filter((m) => m.outcome === "Win").length;
  const losses = matches.filter((m) => m.outcome === "Loss").length;
  const draws = matches.filter((m) => m.outcome === "Draw").length;

  return (
    <>
      <div className="mb-3 flex items-center gap-4">
        <img
          src={avatarUrl}
          alt="Profile avatar"
          className="h-[72px] w-[72px] rounded-full border border-tavern-divider/40 bg-tavern-bg object-cover"
        />
        <div>
          <div className="font-bold text-tavern-cream">{profile.username}</div>
          <div className="text-[13px] text-tavern-gold-light">{profile.email}</div>
          <label className="mt-1.5 inline-block cursor-pointer rounded-md border border-tavern-gold-light/30 bg-tavern-bg px-2.5 py-1 text-xs text-tavern-gold-light hover:bg-tavern-ink/60">
            {uploading ? "Uploading..." : "Change avatar"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onFile}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <h3 className="mt-4 mb-2 text-[15px] text-tavern-gold-light">Identity</h3>
      <dl className="m-0 flex flex-col gap-1.5">
        <Row label="Username" value={profile.username} />
        <Row label="Email" value={profile.email} />
        <Row label="Member since" value={fmtDate(profile.createdAt)} />
      </dl>

      <h3 className="mt-4 mb-2 text-[15px] text-tavern-gold-light">
        Match history ({matches.length})
      </h3>
      {matches.length === 0 ? (
        <p className="m-0 text-tavern-gold-light">No games played yet.</p>
      ) : (
        <>
          <div className="mb-2 text-[13px] text-tavern-gold-light">
            {wins}W · {losses}L · {draws}D
          </div>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {matches.map((m) => (
              <li
                key={m.id}
                className="grid grid-cols-[auto_auto_1fr_auto_auto] items-center gap-3 border-b border-tavern-divider/20 py-1.5 text-sm"
              >
                <span className="text-tavern-gold-light/70">{fmtDay(m.createdAt)}</span>
                <span className={outcomeClass(m.outcome)}>{m.outcome}</span>
                <span>vs {m.opponentName ?? "Unknown"}</span>
                <span className="text-tavern-gold-light/70">
                  {Math.ceil(m.moves / 2)} moves
                </span>
                <button
                  className="rounded-md border border-tavern-divider/40 bg-tavern-ink/60 px-2.5 py-[3px] text-xs text-tavern-gold-light hover:bg-tavern-ink"
                  onClick={() => navigate(`/game/${m.id}/replay`)}
                >
                  ▶ Replay
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Row({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="flex gap-3">
      <dt className="min-w-[160px] text-tavern-gold-light">{label}</dt>
      <dd className="m-0">{value}</dd>
    </div>
  );
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString("en-GB");
}

function fmtDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB");
}

function outcomeClass(outcome: string): string {
  const color =
    outcome === "Win"
      ? "text-tavern-success-light"
      : outcome === "Loss"
        ? "text-tavern-danger-light"
        : "text-tavern-gold-light";
  return `${color} min-w-[38px] font-bold`;
}