export const THEMES = [
    { name: "FlagQuest", accent: "#5eead4" },
    { name: "Blue", accent: "#77bcff" },
    { name: "Violet", accent: "#be9aff" },
    { name: "Pink", accent: "#faadff" },
    { name: "Coral", accent: "#ff8878" },
    { name: "Orange", accent: "#e67e22" },
    { name: "Gold", accent: "#ffdb63" },
    { name: "Green", accent: "#85ed94" }
] as const;

export type Theme = typeof THEMES[number];
const STORAGE_KEY = "flagquest.theme";

export let currentTheme = loadTheme();

function loadTheme(): Theme {
    try {
        const name = localStorage.getItem(STORAGE_KEY);
        return THEMES.find(theme => theme.name === name) ?? THEMES[0];
    } catch {
        return THEMES[0];
    }
}

export function applyTheme(): void {
    const root = document.documentElement;
    root.style.setProperty("--accent", currentTheme.accent);
    root.toggleAttribute("data-tinted", currentTheme !== THEMES[0]);
}

export function selectTheme(theme: Theme): void {
    currentTheme = theme;
    applyTheme();
    try {
        localStorage.setItem(STORAGE_KEY, theme.name);
    } catch {
        // Keep the theme active for this page when storage is unavailable.
    }
}
