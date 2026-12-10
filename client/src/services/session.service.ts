export interface PlayerSession {
    lobbyId: string;
    playerId: string;
    sessionToken: string;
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
        const session: Partial<PlayerSession> | null = JSON.parse(value);
        if (
            typeof session?.lobbyId === "string" &&
            typeof session.playerId === "string" &&
            typeof session.sessionToken === "string" &&
            /^[a-f0-9]{64}$/.test(session.sessionToken)
        ) {
            return {
                lobbyId: session.lobbyId,
                playerId: session.playerId,
                sessionToken: session.sessionToken
            };
        }
    } catch {
        // Clear invalid and pre-token sessions below.
    }

    clearSession();
    return null;
}

export function clearSession(): void {
    sessionStorage.removeItem(SESSION_KEY);
}
