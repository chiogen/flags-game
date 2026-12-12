import { API_URL } from "../config";
import { apiRequest } from "./api.service";

export function getFlagUrl(code: string): string {
    return `${API_URL}/flags/${encodeURIComponent(code.toLowerCase())}`;
}

export function getRoundFlagUrl(
    lobbyId: string,
    roundId: string,
    flagId: string
): string {
    return `${API_URL}/lobbies/${encodeURIComponent(lobbyId)}`
        + `/rounds/${encodeURIComponent(roundId)}/flags/${encodeURIComponent(flagId)}`;
}

export function getAvailableFlags(): Promise<string[]> {
    return apiRequest<string[]>("/flags");
}
