import type { Player } from "./lobby";

export type GamePhase = "round" | "reveal" | "finished";

export interface PublicRound {
    id: string;
    number: number;
    startedAt: number;
    endsAt: number;
    answeredPlayerIds: string[];
}

export interface PublicGame {
    lobbyId: string;
    phase: GamePhase;
    totalRounds: number;

    currentRound: PublicRound | null;
    players: Player[];

    revealedCountry: {
        code: string;
        name: string;
    } | null;

    nextRoundAt: number | null;
}

export interface GuessResult {
    correct: boolean;
    points: number;
}
