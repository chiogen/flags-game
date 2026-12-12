import type { GameMode, GamePhase, PublicRound } from "../../../shared/contracts.js";

export type {
    GameMode,
    QuestionContent,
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

export interface Question {
    prompt: PublicRound["prompt"];
    options: PublicRound["options"];
    correctOptionId: string;
    // Only opaque flag IDs are exposed to clients.
    flags: Map<string, string>;
}

export interface GameRound {
    id: string;
    question: Question;
    startedAt: number;
    endsAt: number;
    answers: RoundAnswer[];
}

export interface Game {
    lobbyId: string;
    phase: GamePhase;

    mode: GameMode;
    questions: Question[];
    currentRoundIndex: number;
    currentRound: GameRound | null;

    nextRoundAt: number | null;
}
