import { GameState } from "../game";

export interface PlayerInfo {
  id: string;
  name: string;
}

export interface GameRoomInfo {
  roomId: string;
  players: {
    1: PlayerInfo;
    2: PlayerInfo;
  };
}

export interface MatchFoundPayload {
  room: GameRoomInfo;
  yourPlayerId: string;
  yourPlayerNumber: 1 | 2;
}

export interface JoinQueuePayload {
  name: string;
}

export interface QueueStatusPayload {
  position: number;
}

export interface GameStatePayload {
  roomId: string;
  state: GameState;
  version: number;
}

export interface PlayMovePayload {
  roomId: string;
  holeIndex: number;
  expectedVersion: number;
}

export interface GameMoveRejectedPayload {
  message: string;
}

export interface TurnStartedPayload {
  deadline: number;
  playerNumber: 1 | 2;
}

export interface GameForfeitPayload {
  winner: 1 | 2;
  reason: "left" | "disconnected";
}

export interface TurnStartedPayload {
  deadline: number;
  playerNumber: 1 | 2;
}

export interface AutoMovePlayedPayload {
  playerNumber: 1 | 2;
  holeIndex: number;
}
