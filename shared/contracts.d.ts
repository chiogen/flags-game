export interface Player {
    id: string;
    name: string;
    score: number;
    isReady: boolean;
}

export type LobbyStatus = "waiting" | "playing" | "finished";

export type GameMode = "guess-flag" | "guess-country";

export interface LobbySettings {
    mode: GameMode;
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
    sessionToken: string;
}

export interface LeaveLobbyRequest {
    sessionToken: string;
}

export type GamePhase = "round" | "reveal" | "finished";

export type QuestionContent =
    | { kind: "text"; text: string }
    | { kind: "flag"; flagId: string };

export interface PublicRound {
    id: string;
    number: number;
    startedAt: number;
    endsAt: number;
    answeredPlayerIds: string[];
    prompt: QuestionContent;
    options: { id: string; content: QuestionContent }[];
    correctOptionId: string | null;
}

export interface PublicGame {
    mode: GameMode;
    lobbyId: string;
    phase: GamePhase;
    totalRounds: number;

    currentRound: PublicRound | null;
    players: Player[];

    nextRoundAt: number | null;
}

export interface GuessResult {
    correct: boolean;
    points: number;
}

export type SocketResponse<T> =
    | { success: true; data: T }
    | { success: false; error: string; code?: "session-ended" };

export type Acknowledge<T> = (
    response: SocketResponse<T>
) => void;

export interface ClientToServerEvents {
    "lobby:subscribe": (
        lobbyId: string,
        sessionToken: string,
        ack: Acknowledge<Lobby>
    ) => void;

    "lobby:set-mode": (
        mode: GameMode,
        ack: Acknowledge<null>
    ) => void;

    "game:start": (
        ack: Acknowledge<PublicGame>
    ) => void;

    "game:guess": (
        roundId: string,
        optionId: string,
        ack: Acknowledge<GuessResult>
    ) => void;

    "game:state": (
        ack: Acknowledge<PublicGame>
    ) => void;
}

export interface ServerToClientEvents {
    "lobby:updated": (lobby: Lobby) => void;
    "lobby:session-ended": (lobbyId: string) => void;
    "game:updated": (game: PublicGame) => void;
}
