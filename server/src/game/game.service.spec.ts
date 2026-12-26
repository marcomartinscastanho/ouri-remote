import { createInitialState, getEligibleMoves } from "@ouri-remote/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameService } from "./game.service.js";

describe("GameService", () => {
  let service: GameService;

  beforeEach(() => {
    service = new GameService();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("applyMove", () => {
    it("applies a legal move", () => {
      const state = createInitialState();
      const result = service.applyMove(state, 1, 0);
      expect(result).not.toBeNull();
      expect(result).not.toEqual(state);
    });

    it("rejects a move from the opponent side", () => {
      const state = createInitialState();
      expect(service.applyMove(state, 1, 6)).toBeNull();
    });

    it("rejects a move when it is the other player’s turn", () => {
      const state = createInitialState();
      expect(service.applyMove(state, 2, 0)).toBeNull();
    });
  });

  describe("applyAutomaticMove", () => {
    it("selects and applies an eligible move", () => {
      const state = createInitialState();
      const eligibleMoves = getEligibleMoves(state);

      vi.spyOn(Math, "random").mockReturnValue(0);

      const result = service.applyAutomaticMove(state, 1);
      expect(result).not.toBeNull();
      expect(result?.holeIndex).toBe(eligibleMoves[0]);
      expect(result?.state).not.toEqual(state);
    });

    it("returns null when there are no eligible moves", () => {
      const state = createInitialState();
      // All holes are empty.
      const stateWithoutMoves = {
        ...state,
        board: Array(12).fill(0),
      };
      expect(service.applyAutomaticMove(stateWithoutMoves, 1)).toBeNull();
    });
  });
});
