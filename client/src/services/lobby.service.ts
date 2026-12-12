import type { GameMode } from "../models/game";
import type {
    LeaveLobbyRequest,
    Lobby,
    LobbyJoinResponse
} from "../models/lobby";
import { apiRequest } from "./api.service";

const BASE_PATH = "/lobbies";

export function createLobby(
    name: string,
    mode?: GameMode
): Promise<LobbyJoinResponse> {
    return apiRequest<LobbyJoinResponse>(BASE_PATH, {
        method: "POST",
        body: JSON.stringify({ name, mode })
    });
}

export function getLobby(
    lobbyId: string
): Promise<Lobby> {
    return apiRequest<Lobby>(
        `${BASE_PATH}/${encodeURIComponent(lobbyId)}`
    );
}

export function joinLobby(
    lobbyId: string,
    name: string
): Promise<LobbyJoinResponse> {
    return apiRequest<LobbyJoinResponse>(
        `${BASE_PATH}/${encodeURIComponent(lobbyId)}/join`,
        {
            method: "POST",
            body: JSON.stringify({ name })
        }
    );
}

export function leaveLobby(
    lobbyId: string,
    sessionToken: string
): Promise<void> {
    const body: LeaveLobbyRequest = { sessionToken };
    return apiRequest<void>(
        `${BASE_PATH}/${encodeURIComponent(lobbyId)}/leave`,
        {
            method: "POST",
            signal: AbortSignal.timeout(5000),
            body: JSON.stringify(body)
        }
    );
}
