import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { randomInt } from "node:crypto";

import type { Country } from "../models/country.js";
import { flagService } from "./flag.service.js";

const require = createRequire(import.meta.url);

const countryFile = require.resolve("flag-icons/country.json");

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

}

export const countryService = new CountryService();