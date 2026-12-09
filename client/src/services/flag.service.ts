import { apiRequest } from "./api.service";

const API_URL = import.meta.env.VITE_API_URL;

export function getFlagUrl(code: string): string {
    return `${API_URL}/flags/${encodeURIComponent(code.toLowerCase())}`;
}

export function getRoundFlagUrl(
    lobbyId: string,
    roundId: string
): string {
    return `${API_URL}/lobbies/${encodeURIComponent(lobbyId)}` + `/rounds/${encodeURIComponent(roundId)}/flag`;
}

export function getAvailableFlags(): Promise<string[]> {
    return apiRequest<string[]>("/flags");
}