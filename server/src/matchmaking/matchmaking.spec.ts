import { describe, expect, it } from "vitest";
import { MatchmakingService } from "./matchmaking.service.js";

function createPlayer(id: string) {
  return {
    id,
    name: `Player ${id}`,
    socket: {} as any,
  };
}

describe("MatchmakingService", () => {
  it("queues the first player", () => {
    const service = new MatchmakingService();
    expect(service.addPlayer(createPlayer("a"))).toEqual({
      status: "queued",
      position: 1,
    });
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
  });

  it("does not queue the same player twice", () => {
    const service = new MatchmakingService();
    const player = createPlayer("a");
    service.addPlayer(player);
    expect(service.addPlayer(player)).toEqual({
      status: "already-queued",
    });
  });

  it("removes a player from the queue", () => {
    const service = new MatchmakingService();
    service.addPlayer(createPlayer("a"));
    expect(service.removePlayer("a")).toBe(true);
    expect(service.isQueued("a")).toBe(false);
  });

  it("does not match a cancelled player", () => {
    const service = new MatchmakingService();
    service.addPlayer(createPlayer("a"));
    service.removePlayer("a");
    const result = service.addPlayer(createPlayer("b"));
    expect(result).toEqual({
      status: "queued",
      position: 1,
    });
  });
});
