import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { randomInt } from "node:crypto";

import type { Country } from "../models/country.js";
import { flagService } from "./flag.service.js";

const require = createRequire(import.meta.url);

const countryFile = require.resolve("flag-icons/country.json");

// Different ISO codes can render as the same flag in flag-icons' 4:3 assets.
const SHARED_FLAG_DESIGNS = [
    ["fr", "bl", "gf", "gp", "mf", "pm", "re", "wf", "yt"],
    ["au", "hm"],
    ["nl", "bq"],
    ["no", "bv", "sj"],
    ["gb", "sh"],
    ["us", "um"]
];
const FLAG_DESIGN_BY_CODE = new Map(
    SHARED_FLAG_DESIGNS.flatMap(([design, ...codes]) => codes.map(code => [code, design] as const))
);

class CountryService {
    private readonly countries: Country[];

    constructor() {
        const data = JSON.parse(
            readFileSync(countryFile, "utf8")
        ) as Country[];

        this.countries = data.filter(country =>
            country.iso && flagService.getFlagPath(country.code)
        );
    }

    public getAll(): Country[] {
        return [...this.countries];
    }

    public getRandomCountries(amount: number, distinctFlags = false): Country[] {
        // A flag prompt should only appear once, even when territories share a design.
        const pool = distinctFlags
            ? this.countries.filter(country => !FLAG_DESIGN_BY_CODE.has(country.code))
            : [...this.countries];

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

    public getDistractors(answer: Country, amount: number): Country[] {
        const usedDesigns = new Set([FLAG_DESIGN_BY_CODE.get(answer.code) ?? answer.code]);
        const distinctCountries = this.getRandomCountries(this.countries.length).filter(country => {
            const design = FLAG_DESIGN_BY_CODE.get(country.code) ?? country.code;
            if (usedDesigns.has(design)) {
                return false;
            }

            usedDesigns.add(design);
            return true;
        });

        if (distinctCountries.length < amount) {
            throw new Error("Not enough distinct flags");
        }

        return distinctCountries.slice(0, amount);
    }
}

export const countryService = new CountryService();
