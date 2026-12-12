import { randomInt, randomUUID } from "node:crypto";
import type { Question } from "../models/game.js";
import { countryService } from "../services/country.service.js";

export function createCountryQuestions(count: number): Question[] {
    return countryService.getRandomCountries(count, true).map(country => {
        const flagId = randomUUID();
        const correctOptionId = randomUUID();
        const options = countryService.getDistractors(country, 3).map(choice => ({
            id: randomUUID(),
            content: { kind: "text" as const, text: choice.name }
        }));
        options.splice(randomInt(options.length + 1), 0, {
            id: correctOptionId,
            content: { kind: "text", text: country.name }
        });

        return {
            prompt: { kind: "flag", flagId },
            options,
            correctOptionId,
            flags: new Map([[flagId, country.code]])
        };
    });
}
