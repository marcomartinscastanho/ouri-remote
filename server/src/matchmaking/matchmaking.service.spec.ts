import { describe, expect, it } from "vitest";
import { MatchmakingService } from "./matchmaking.service.js";
import type { ConnectedPlayer } from "./matchmaking.types.js";

function createPlayer(id: string, socketId = `socket-${id}`): ConnectedPlayer {
  return {
    id,
    name: `Player ${id}`,
    socket: { id: socketId } as ConnectedPlayer["socket"],
    reconnectToken: `token-${id}`,
    reconnectTokenHash: `hash-${id}`,
  };
}

describe("MatchmakingService", () => {
  it("queues the first player", () => {
    const service = new MatchmakingService();
    expect(service.addPlayer(createPlayer("a"))).toEqual({
      status: "queued",
      position: 1,
    });
    expect(service.isQueued("a")).toBe(true);
  });

  it("matches the second player with the first", () => {
    const service = new MatchmakingService();
    const playerA = createPlayer("a");
    const playerB = createPlayer("b");
    service.addPlayer(playerA);
    expect(service.addPlayer(playerB)).toEqual({
      status: "matched",
      opponent: playerA,
    });
    expect(service.isQueued("a")).toBe(false);
    expect(service.isQueued("b")).toBe(false);
  });

  it("matches waiting players in FIFO order", () => {
    const service = new MatchmakingService();
    const playerA = createPlayer("a");
    const playerB = createPlayer("b");
    const playerC = createPlayer("c");
    const playerD = createPlayer("d");
    // A waits; B matches with A.
    service.addPlayer(playerA);
    service.addPlayer(playerB);
    // C waits; D must match with C.
    service.addPlayer(playerC);
    expect(service.addPlayer(playerD)).toEqual({
      status: "matched",
      opponent: playerC,
    });
    expect(service.isQueued("a")).toBe(false);
    expect(service.isQueued("c")).toBe(false);
  });

  it("does not queue the same player twice", () => {
    const service = new MatchmakingService();
    const player = createPlayer("a");
    service.addPlayer(player);
    expect(service.addPlayer(player)).toEqual({
      status: "already-queued",
    });
    expect(service.isQueued("a")).toBe(true);
  });

  it("detects whether a socket is already queued", () => {
    const service = new MatchmakingService();
    const player = createPlayer("player-1", "socket-1");
    service.addPlayer(player);
    expect(service.isSocketQueued("socket-1")).toBe(true);
    expect(service.isSocketQueued("socket-2")).toBe(false);
  });

  it("does not queue a duplicate player ID with a different socket", () => {
    const service = new MatchmakingService();
    service.addPlayer(createPlayer("a", "old-socket"));
    expect(service.addPlayer(createPlayer("a", "new-socket"))).toEqual({
      status: "already-queued",
    });
  });

  it("removes a player by stable player ID", () => {
    const service = new MatchmakingService();
    service.addPlayer(createPlayer("a"));
    expect(service.removePlayer("a")).toBe(true);
    expect(service.isQueued("a")).toBe(false);
  });

  it("returns false when removing an unknown player ID", () => {
    const service = new MatchmakingService();
    expect(service.removePlayer("unknown")).toBe(false);
  });

  it("removes a player by socket ID", () => {
    const service = new MatchmakingService();
    const player = createPlayer("a", "socket-123");
    service.addPlayer(player);
    expect(service.removePlayerBySocketId("socket-123")).toBe(true);
    expect(service.isQueued("a")).toBe(false);
  });

  it("returns false when removing an unknown socket ID", () => {
    const service = new MatchmakingService();
    service.addPlayer(createPlayer("a"));
    expect(service.removePlayerBySocketId("unknown-socket")).toBe(false);
    expect(service.isQueued("a")).toBe(true);
  });

  it("does not match a cancelled player", () => {
    const service = new MatchmakingService();
    service.addPlayer(createPlayer("a"));
    service.removePlayer("a");
    expect(service.addPlayer(createPlayer("b"))).toEqual({
      status: "queued",
      position: 1,
    });
    expect(service.isQueued("a")).toBe(false);
    expect(service.isQueued("b")).toBe(true);
  });
});
