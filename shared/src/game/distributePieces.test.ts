import { describe, expect, it } from "vitest";
import { distributePieces } from "./distributePieces";

describe("distributePieces", () => {
  it("empties the starting hole", () => {
    const board = [4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const result = distributePieces(board, 0);
    expect(result[0]).toBe(0);
  });

  it("distributes pieces one by one in circular order", () => {
    const board = [3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const result = distributePieces(board, 0);
    expect(result).toEqual([0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("wraps around the board", () => {
    const board = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4];
    const result = distributePieces(board, 11);
    expect(result).toEqual([1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("skips the starting hole when completing a circuit", () => {
    const board = [11, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const result = distributePieces(board, 0);
    expect(result).toEqual([0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  });

  it("preserves the total number of pieces", () => {
    const board = [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];
    const result = distributePieces(board, 2);
    expect(result.reduce((sum, n) => sum + n, 0)).toBe(48);
  });

  it("does not mutate the original board", () => {
    const board = [4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const original = [...board];
    distributePieces(board, 0);
    expect(board).toEqual(original);
  });
});
