import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { existsSync, readdirSync } from "node:fs";

const require = createRequire(import.meta.url);

const packageRoot = dirname(
    require.resolve("flag-icons/package.json")
);

const flagsDirectory = join(packageRoot, "flags", "4x3");

class FlagService {
    public getFlagPath(code: string): string | undefined {
        code = code.toLowerCase();

        if (!/^[a-z]{2}$/.test(code)) {
            return undefined;
        }

        const path = join(flagsDirectory, `${code}.svg`);

        return existsSync(path) ? path : undefined;
    }

    public getAvailableCodes(): string[] {
        return readdirSync(flagsDirectory)
            .filter(file => /^[a-z]{2}\.svg$/.test(file))
            .map(file => file.replace(".svg", ""))
            .sort();
    }

    public getRandomCode(): string {
        const codes = this.getAvailableCodes();

        return codes[Math.floor(Math.random() * codes.length)];
    }
}

export const flagService = new FlagService();