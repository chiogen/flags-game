export interface Player {
    id: string;
    name: string;
    score: number;
    isReady: boolean;
}

export type LobbyStatus = "waiting" | "playing" | "finished";

export interface LobbySettings {
    maxPlayers: number;
    rounds: number;
    roundDuration: number;
}

export interface Lobby {
    id: string;
    hostId: string;
    players: Player[];
    status: LobbyStatus;
    settings: LobbySettings;
    createdAt: number;
}

export interface LobbyJoinResponse {
    lobby: Lobby;
    playerId: string;
}