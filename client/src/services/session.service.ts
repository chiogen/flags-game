export interface PlayerSession {
    lobbyId: string;
    playerId: string;
}

const SESSION_KEY = "flag-game-session";

export function saveSession(session: PlayerSession): void {
    sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify(session)
    );
}

export function getSession(): PlayerSession | null {
    const value = sessionStorage.getItem(SESSION_KEY);

    if (!value) {
        return null;
    }

    try {
        return JSON.parse(value) as PlayerSession;
    } catch {
        clearSession();
        return null;
    }
}

export function clearSession(): void {
    sessionStorage.removeItem(SESSION_KEY);
}