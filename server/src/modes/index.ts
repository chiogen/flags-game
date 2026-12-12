import type { GameMode, Question } from "../models/game.js";
import { createFlagQuestions } from "./guess-flag.js";

export const DEFAULT_MODE: GameMode = "guess-flag";

export const questionGenerators: Record<GameMode, (count: number) => Question[]> = {
    "guess-flag": createFlagQuestions
};

export function isGameMode(value: unknown): value is GameMode {
    return typeof value === "string" && Object.hasOwn(questionGenerators, value);
}
