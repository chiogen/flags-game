import { randomInt, randomUUID } from "node:crypto";
import type { Question } from "../models/game.js";
import { countryService } from "../services/country.service.js";

export function createFlagQuestions(count: number): Question[] {
    return countryService.getRandomCountries(count).map(country => {
        const choices = countryService.getDistractors(country, 3);
        const correctIndex = randomInt(choices.length + 1);
        choices.splice(correctIndex, 0, country);

        const flags = new Map<string, string>();
        const options = choices.map(choice => {
            const id = randomUUID();
            flags.set(id, choice.code);
            return { id, content: { kind: "flag" as const, flagId: id } };
        });

        return {
            prompt: { kind: "text", text: country.name },
            options,
            correctOptionId: options[correctIndex].id,
            flags
        };
    });
}
