import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { randomInt } from "node:crypto";

import type { Country } from "../models/country.js";
import { flagService } from "./flag.service.js";

const require = createRequire(import.meta.url);

const countryFile = require.resolve("flag-icons/country.json");

const aliases: Record<string, string[]> = {
    de: ["Deutschland"],
    gb: ["UK", "Great Britain", "Britain"],
    us: ["USA", "United States", "America"],
    cz: ["Czech Republic", "Czechia"],
    kr: ["South Korea"],
    kp: ["North Korea"],
    nl: ["Netherlands", "Holland"],
    tr: ["Turkey", "Türkiye"],
    ci: ["Ivory Coast"],
    va: ["Vatican City"],
    ae: ["UAE"],
    vn: ["Vietnam", "Viet Nam"]
};

class CountryService {
    private readonly countries: Country[];

    constructor() {
        const data = JSON.parse(
            readFileSync(countryFile, "utf8")
        ) as Country[];

        this.countries = data
            .filter(country =>
                country.iso &&
                flagService.getFlagPath(country.code)
            )
            .map(country => ({
                ...country,
                aliases: aliases[country.code] ?? []
            }));
    }

    public getAll(): Country[] {
        return [...this.countries];
    }

    public getRandomCountries(amount: number): Country[] {
        const pool = [...this.countries];

        if (
            !Number.isInteger(amount) ||
            amount < 1 ||
            amount > pool.length
        ) {
            throw new Error("Invalid country amount");
        }

        // Fisher-Yates shuffle
        for (let i = pool.length - 1; i > 0; i--) {
            const j = randomInt(i + 1);

            [pool[i], pool[j]] = [pool[j], pool[i]];
        }

        return pool.slice(0, amount);
    }

    public isCorrectGuess(
        country: Country,
        guess: string
    ): boolean {
        const normalizedGuess = this.normalize(guess);

        const acceptedNames = [
            country.name,
            ...(country.aliases ?? [])
        ];

        return acceptedNames.some(
            name => this.normalize(name) === normalizedGuess
        );
    }

    private normalize(value: string): string {
        return value
            .normalize("NFD")
            .replace(/\p{M}/gu, "")
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]/gu, "");
    }
}

export const countryService = new CountryService();