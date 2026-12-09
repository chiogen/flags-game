import type { Lobby } from "../models/lobby.js";
import type {
    PublicGame,
    GuessResult
} from "../models/game.js";

export type SocketResponse<T> =
    | { success: true; data: T }
    | { success: false; error: string };

export type Acknowledge<T> = (
    response: SocketResponse<T>
) => void;

export interface ClientToServerEvents {
    "lobby:subscribe": (
        lobbyId: string,
        playerId: string,
        ack: Acknowledge<Lobby>
    ) => void;

    "game:start": (
        ack: Acknowledge<PublicGame>
    ) => void;

    "game:guess": (
        roundId: string,
        guess: string,
        ack: Acknowledge<GuessResult>
    ) => void;

    "game:state": (
        ack: Acknowledge<PublicGame>
    ) => void;
}

export interface ServerToClientEvents {
    "lobby:updated": (lobby: Lobby) => void;
    "game:updated": (game: PublicGame) => void;
}

export interface InterServerEvents {}

export interface SocketData {
    lobbyId?: string;
    playerId?: string;
}