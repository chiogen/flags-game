import type {
    Lobby,
    LobbyJoinResponse
} from "../models/lobby";
import { apiRequest } from "./api.service";

const BASE_PATH = "/lobbies";

export function createLobby(
    name: string
): Promise<LobbyJoinResponse> {
    return apiRequest<LobbyJoinResponse>(BASE_PATH, {
        method: "POST",
        body: JSON.stringify({ name })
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
    playerId: string
): Promise<void> {
    return apiRequest<void>(
        `${BASE_PATH}/${encodeURIComponent(lobbyId)}/leave`,
        {
            method: "POST",
            body: JSON.stringify({ playerId })
        }
    );
}