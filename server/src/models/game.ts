import type { Country } from "./country.js";
import type { Player } from "./lobby.js";

export type GamePhase =
    | "round"
    | "reveal"
    | "finished";

export interface RoundAnswer {
    playerId: string;
    answeredAt: number;
    points: number;
}

// Private server-side state

export interface GameRound {
    id: string;
    country: Country;
    startedAt: number;
    endsAt: number;
    answers: RoundAnswer[];
}

export interface Game {
    lobbyId: string;
    phase: GamePhase;

    countries: Country[];
    currentRoundIndex: number;
    currentRound: GameRound | null;

    nextRoundAt: number | null;
}

// Public client-side state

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