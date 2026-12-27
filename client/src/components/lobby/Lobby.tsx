import "./Lobby.css";

type LobbyStatus = "idle" | "searching" | "matched" | "error";

interface LobbyProps {
  connected: boolean;
  name: string;
  status: LobbyStatus;
  message: string;
  onNameChange: (name: string) => void;
  onFindOpponent: () => void;
  onCancelSearch: () => void;
}

export function Lobby({ connected, name, status, message, onNameChange, onFindOpponent, onCancelSearch }: LobbyProps) {
  const searching = status === "searching";

  return (
    <main className="lobby">
      <div className="lobby__content">
        <header className="lobby__header">
          <div className="lobby__brand">
            <span className="lobby__brand-icon">◈</span>
            <span>OURI</span>
          </div>
          <h1 className="lobby__title">
            Think ahead.
            <br />
            <span>Play smart.</span>
          </h1>
          <p className="lobby__description">
            Challenge another player in a battle of strategy. Choose your moves carefully and be the first to reach 25
            points.
          </p>
        </header>
        <section className="lobby__card">
          <div className="lobby__card-heading">
            <h2>Find a match</h2>
            <span className={`lobby__connection ${connected ? "lobby__connection--online" : ""}`}>
              <span className="lobby__connection-dot" />
              {connected ? "Connected" : "Connecting..."}
            </span>
          </div>
          <label className="lobby__label" htmlFor="player-name">
            Your name <span>(optional)</span>
          </label>
          <input
            id="player-name"
            className="lobby__input"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            maxLength={20}
            disabled={searching}
            placeholder="Enter your name"
          />
          {!searching ? (
            <button className="lobby__button" onClick={onFindOpponent} disabled={!connected}>
              Find opponent
              <span aria-hidden="true">→</span>
            </button>
          ) : (
            <button className="lobby__button lobby__button--secondary" onClick={onCancelSearch}>
              Cancel search
            </button>
          )}
          <div className={`lobby__message ${searching ? "lobby__message--searching" : ""}`} aria-live="polite">
            {searching && <span className="lobby__spinner" />}
            {message}
          </div>
        </section>
        <footer className="lobby__footer">First to 25 points wins · 30 seconds per turn</footer>
      </div>
    </main>
  );
}
