import React from "react";

const CHOICES = [
  { code: "Q", label: "♛ Queen"  },
  { code: "R", label: "♜ Rook"   },
  { code: "B", label: "♝ Bishop" },
  { code: "N", label: "♞ Knight" },
];

type Props = { isWhite: boolean; onChoose: (piece: string) => void };

export function PromotionOverlay({ isWhite, onChoose }: Props) {
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 10, display: "flex", alignItems: "center", justifyContent: "center", gap: 12, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(4px)" }}>
      {CHOICES.map(({ code, label }) => (
        <button key={code} onClick={() => onChoose(isWhite ? code : code.toLowerCase())} style={{ padding: "18px 24px", fontSize: 20, cursor: "pointer", background: "rgba(255,255,255,0.08)", color: "#fff", border: "1px solid rgba(255,255,255,0.3)", borderRadius: 10 }}>
          {label}
        </button>
      ))}
    </div>
  );
}
