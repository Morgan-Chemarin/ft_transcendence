import React from "react";
import { PromotionOverlay } from "../babylon/PromotionOverlay";
import { useChessGame } from "../babylon/useChessGame";

export function GamePage({ onBack }: { onBack: () => void }): JSX.Element {
  const {
    canvasRef,
    botThinking,
    cameraMoved,
    setCameraMoved,
    promotionPending,
    gameOver,
    playerIsWhite,
    setPlayerIsWhite,
    onPromotionChoose,
    resetCamera,
  } = useChessGame();

  const colorBtnStyle: React.CSSProperties = {
    background: "rgba(255,255,255,0.12)",
    color: "#fff",
    border: "1px solid rgba(255,255,255,0.35)",
    borderRadius: 20,
    padding: "10px 28px",
    fontSize: 16,
    fontFamily: "'Exo 2', sans-serif",
    letterSpacing: "0.05em",
    cursor: "pointer",
  };

  return (
    <div
      style={{
        height: "100%",
        background: "#1a1a1a",
        color: "#fff",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: 20,
      }}
    >
      <button
        onClick={onBack}
        style={{
          alignSelf: "flex-start",
          background: "transparent",
          color: "#fff",
          border: "1px solid #555",
          borderRadius: 6,
          padding: "6px 12px",
          cursor: "pointer",
        }}
      >
        ← Retour
      </button>

      <h1>Chess vs Bot</h1>

      <div
        id="babylon-window"
        style={{
          width: "75vw",
          height: "75vh",
          borderRadius: 8,
          overflow: "hidden",
          boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
          position: "relative",
        }}
      >
        <canvas
          id="canvas"
          ref={canvasRef}
          style={{ width: "100%", height: "100%", display: "block" }}
        />
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Exo+2:wght@600&display=swap');
          @keyframes dot-blink {
            0%, 80%, 100% { opacity: 0; }
            40% { opacity: 1; }
          }
          .dot { animation: dot-blink 1.4s infinite both; }
          .dot:nth-child(2) { animation-delay: 0.2s; }
          .dot:nth-child(3) { animation-delay: 0.4s; }
        `}</style>

        {playerIsWhite === null && (
          <div style={{
            position: "absolute",
            inset: 0,
            background: "rgba(0,0,0,0.8)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 24,
            zIndex: 20,
          }}>
            <span style={{
              fontSize: 28,
              fontFamily: "'Exo 2', sans-serif",
              fontWeight: 600,
              color: "#fff",
              letterSpacing: "0.05em",
            }}>
              Choose your pieces
            </span>
            <div style={{ display: "flex", gap: 16 }}>
              <button style={colorBtnStyle} onClick={() => setPlayerIsWhite(false)}>♔ Blacks</button>
              <button style={colorBtnStyle} onClick={() => setPlayerIsWhite(true)}>♚ Whites</button>
            </div>
          </div>
        )}

        {gameOver && (
          <div style={{
            position: "absolute",
            inset: 0,
            background: "rgba(0,0,0,0.72)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 20,
            zIndex: 10,
          }}>
            <span style={{
              fontSize: 32,
              fontFamily: "'Exo 2', sans-serif",
              fontWeight: 600,
              color: "#fff",
              letterSpacing: "0.05em",
            }}>
              {gameOver}
            </span>
            <button
              onClick={onBack}
              style={{
                background: "rgba(255,255,255,0.12)",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.35)",
                borderRadius: 20,
                padding: "8px 24px",
                fontSize: 14,
                fontFamily: "'Exo 2', sans-serif",
                cursor: "pointer",
              }}
            >
              ← Return
            </button>
          </div>
        )}

        {promotionPending && (
          <PromotionOverlay
            isWhite={promotionPending.isWhite}
            onChoose={onPromotionChoose}
          />
        )}

        {botThinking && (
          <div style={{
            position: "absolute",
            top: 12,
            left: 0, right: 0,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}>
            <span style={{
              background: "rgba(0,0,0,0.65)",
              color: "#fff",
              padding: "6px 16px",
              borderRadius: 20,
              fontSize: 14,
              fontFamily: "'Exo 2', sans-serif",
              letterSpacing: "0.08em",
            }}>
              Bot thinking<span className="dot">.</span><span className="dot">.</span><span className="dot">.</span>
            </span>
          </div>
        )}

        {cameraMoved && (
          <div style={{
            position: "absolute",
            bottom: 12,
            left: 0, right: 0,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}>
            <button
              onClick={() => { resetCamera(); setCameraMoved(false); }}
              style={{
                pointerEvents: "all",
                background: "rgba(0,0,0,0.65)",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.3)",
                borderRadius: 20,
                padding: "6px 16px",
                fontSize: 13,
                fontFamily: "'Exo 2', sans-serif",
                letterSpacing: "0.06em",
                cursor: "pointer",
              }}
            >
              ⌖ Recentrer ⌖
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
