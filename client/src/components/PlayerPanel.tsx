interface PlayerPanelProps {
  name: string;
  score: number;
  playerNumber: 1 | 2;
  isCurrentTurn: boolean;
  isYou: boolean;
}

export function PlayerPanel({ name, score, playerNumber, isCurrentTurn, isYou }: PlayerPanelProps) {
  return (
    <div
      style={{
        flex: 1,
        padding: "16px",
        borderRadius: "12px",
        border: isCurrentTurn ? "2px solid #16a34a" : "1px solid #ccc",
        background: isCurrentTurn ? "#f0fdf4" : "#f9fafb",
      }}
    >
      <div style={{ fontSize: "13px", color: "#666" }}>
        Player {playerNumber} {isYou && "(You)"}
      </div>
      <div style={{ fontSize: "18px", fontWeight: "bold", marginTop: "4px" }}>{name}</div>
      <div style={{ fontSize: "28px", fontWeight: "bold", marginTop: "8px" }}>
        {score}
        <span style={{ fontSize: "14px", fontWeight: "normal", color: "#666" }}> / 25</span>
      </div>
      {isCurrentTurn && <div style={{ color: "#15803d", fontWeight: "bold", marginTop: "8px" }}>Your turn</div>}
    </div>
  );
}
