import { socket } from "./socket.service";

import type { Lobby } from "../models/lobby";

import type {
    GameMode,
    PublicGame,
    GuessResult
} from "../models/game";

import type {
    SocketResponse
} from "../models/socket.events.js";

export class LobbySessionEndedError extends Error {}

function unwrapResponse<T>(
    response: SocketResponse<T>
): T {
    if (!response.success) {
        if (response.code === "session-ended") {
            throw new LobbySessionEndedError(response.error);
        }
        throw new Error(response.error);
    }

    return response.data;
}

export async function subscribeToLobby(
    lobbyId: string,
    sessionToken: string
): Promise<Lobby> {
    if (!socket.connected) {
        socket.connect();
    }

    const response = await socket
        .timeout(5000)
        .emitWithAck(
            "lobby:subscribe",
            lobbyId,
            sessionToken
        );

    return unwrapResponse(response);
}

export async function setLobbyMode(mode: GameMode): Promise<void> {
    const response = await socket.timeout(5000).emitWithAck("lobby:set-mode", mode);
    unwrapResponse(response);
}

export async function startGame(): Promise<PublicGame> {
    const response = await socket
        .timeout(5000)
        .emitWithAck("game:start");

    return unwrapResponse(response);
}

export async function submitGuess(
    roundId: string,
    optionId: string
): Promise<GuessResult> {
    const response = await socket
        .timeout(5000)
        .emitWithAck("game:guess", roundId, optionId);

    return unwrapResponse(response);
}

export async function getGameState(): Promise<PublicGame> {
    const response = await socket
        .timeout(5000)
        .emitWithAck("game:state");

    return unwrapResponse(response);
}

export function onGameUpdated(
    callback: (game: PublicGame) => void
): () => void {
    socket.on("game:updated", callback);

    return () => {
        socket.off("game:updated", callback);
    };
}
