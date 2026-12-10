import type { GamePhase } from "../../../shared/contracts.js";
import type { Country } from "./country.js";

export type {
    GamePhase,
    GuessResult,
    PublicGame,
    PublicRound
} from "../../../shared/contracts.js";

export interface RoundAnswer {
    playerId: string;
    answeredAt: number;
    points: number;
}

export interface GameRound {
    id: string;
    country: Country;
    options: { id: string; countryCode: string }[];
    correctOptionId: string;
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
