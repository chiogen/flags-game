import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import type { Lobby, LobbyJoinResponse, LobbyStatus, Player } from "../models/lobby.js";

import type { GameMode } from "../models/game.js";
import { DEFAULT_MODE, isGameMode } from "../modes/index.js";

const WAITING_LOBBY_TIMEOUT = 60 * 60 * 1000;
const FINISHED_LOBBY_TIMEOUT = 30 * 60 * 1000;

const LOBBY_CODE_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const LOBBY_CODE_PATTERN = new RegExp(`^[${LOBBY_CODE_CHARACTERS}]{6}$`, "i");

export function isLobbyId(value: unknown): value is string {
    return typeof value === "string" && LOBBY_CODE_PATTERN.test(value);
}

export function isSessionToken(value: unknown): value is string {
    return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

interface LobbyEntry {
    lobby: Lobby;
    playerIdsByToken: Map<string, string>;
    expiresAt: number | null;
}

class LobbyService extends EventEmitter<{
    updated: [lobby: Lobby, reason: "join" | "leave" | "status" | "mode"];
    playerLeft: [lobbyId: string, playerId: string];
    deleted: [lobbyId: string];
}> {
    private readonly lobbies = new Map<string, LobbyEntry>();

    private generateLobbyId(): string {
        let id: string;

        do {
            id = Array.from(
                { length: 6 },
                () => LOBBY_CODE_CHARACTERS[randomInt(LOBBY_CODE_CHARACTERS.length)]
            ).join("");
        } while (this.lobbies.has(id));

        return id;
    }

    private createPlayer(name: string): Player {
        return {
            id: randomUUID(),
            name,
            score: 0,
            isReady: false
        };
    }

    private issueSession(entry: LobbyEntry, playerId: string): LobbyJoinResponse {
        const sessionToken = randomBytes(32).toString("hex");
        entry.playerIdsByToken.set(sessionToken, playerId);
        return { lobby: entry.lobby, playerId, sessionToken };
    }

    public create(name: string, mode: GameMode = DEFAULT_MODE): LobbyJoinResponse {
        const host = this.createPlayer(name);

        const lobby: Lobby = {
            id: this.generateLobbyId(),
            hostId: host.id,
            players: [host],
            status: "waiting",
            settings: {
                mode,
                maxPlayers: 8,
                rounds: 10,
                roundDuration: 30
            },
            createdAt: Date.now()
        };

        const entry: LobbyEntry = {
            lobby,
            playerIdsByToken: new Map(),
            expiresAt: lobby.createdAt + WAITING_LOBBY_TIMEOUT
        };
        this.lobbies.set(lobby.id, entry);

        return this.issueSession(entry, host.id);
    }

    public get(id: string): Lobby | undefined {
        return this.lobbies.get(id.toUpperCase())?.lobby;
    }

    public getAll(): Lobby[] {
        return Array.from(this.lobbies.values(), entry => entry.lobby);
    }

    public getSessionPlayerId(id: string, sessionToken: string): string | undefined {
        return this.lobbies.get(id.toUpperCase())?.playerIdsByToken.get(sessionToken);
    }

    public setMode(id: string, playerId: string, mode: unknown): void {
        const entry = this.lobbies.get(id.toUpperCase());
        if (!entry) {
            throw new Error("Lobby not found");
        }

        const { lobby } = entry;
        if (lobby.hostId !== playerId) {
            throw new Error("Only the host can change the game mode");
        }
        if (lobby.status !== "waiting") {
            throw new Error("Game mode can only be changed in the waiting room");
        }
        if (!isGameMode(mode)) {
            throw new Error("Unsupported game mode");
        }
        if (lobby.settings.mode === mode) return;

        lobby.settings.mode = mode;
        entry.expiresAt = Date.now() + WAITING_LOBBY_TIMEOUT;
        this.emit("updated", lobby, "mode");
    }

    public setStatus(lobby: Lobby, status: LobbyStatus): void {
        const entry = this.lobbies.get(lobby.id);
        if (!entry || entry.lobby !== lobby) {
            return;
        }

        lobby.status = status;
        entry.expiresAt = status === "playing" ? null : Date.now() +
            (status === "finished" ? FINISHED_LOBBY_TIMEOUT : WAITING_LOBBY_TIMEOUT);
        this.emit("updated", lobby, "status");
    }

    public join(id: string, name: string): LobbyJoinResponse {
        const entry = this.lobbies.get(id.toUpperCase());

        if (!entry) {
            throw new Error("Lobby not found");
        }

        const { lobby } = entry;

        if (lobby.status !== "waiting") {
            throw new Error("Game already started");
        }

        if (lobby.players.length >= lobby.settings.maxPlayers) {
            throw new Error("Lobby is full");
        }

        const player = this.createPlayer(name);

        lobby.players.push(player);
        entry.expiresAt = Date.now() + WAITING_LOBBY_TIMEOUT;

        const result = this.issueSession(entry, player.id);
        this.emit("updated", lobby, "join");
        return result;
    }

    public leave(id: string, sessionToken: string): boolean {
        const entry = this.lobbies.get(id.toUpperCase());
        const playerId = entry?.playerIdsByToken.get(sessionToken);

        if (!entry || !playerId) {
            return false;
        }

        const { lobby } = entry;
        const index = lobby.players.findIndex(
            player => player.id === playerId
        );

        if (index === -1) {
            return false;
        }

        entry.playerIdsByToken.delete(sessionToken);
        lobby.players.splice(index, 1);

        if (lobby.players.length === 0) {
            this.lobbies.delete(lobby.id);
        } else if (lobby.hostId === playerId) {
            lobby.hostId = lobby.players[0].id;
        }

        if (lobby.players.length > 0 && lobby.status === "waiting") {
            entry.expiresAt = Date.now() + WAITING_LOBBY_TIMEOUT;
        }

        this.emit("playerLeft", lobby.id, playerId);
        if (lobby.players.length === 0) {
            this.emit("deleted", lobby.id);
        } else {
            this.emit("updated", lobby, "leave");
        }

        return true;
    }

    public expireIdle(now = Date.now()): void {
        for (const [id, entry] of this.lobbies) {
            if (entry.expiresAt !== null && entry.expiresAt <= now) {
                this.delete(id);
            }
        }
    }

    public delete(id: string): boolean {
        const lobby = this.get(id);
        if (!lobby) {
            return false;
        }

        this.lobbies.delete(lobby.id);
        for (const player of lobby.players) {
            this.emit("playerLeft", lobby.id, player.id);
        }
        this.emit("deleted", lobby.id);

        return true;
    }
}

export const lobbyService = new LobbyService();
