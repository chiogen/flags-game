import { randomInt, randomUUID } from "node:crypto";
import type { Lobby, Player } from "../models/lobby.js";

class LobbyService {
    private readonly lobbies = new Map<string, Lobby>();

    private generateLobbyId(): string {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

        let id: string;

        do {
            id = Array.from(
                { length: 6 },
                () => chars[randomInt(chars.length)]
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

    public create(name: string): Lobby {
        const host = this.createPlayer(name);

        const lobby: Lobby = {
            id: this.generateLobbyId(),
            hostId: host.id,
            players: [host],
            status: "waiting",
            settings: {
                maxPlayers: 8,
                rounds: 10,
                roundDuration: 30
            },
            createdAt: Date.now()
        };

        this.lobbies.set(lobby.id, lobby);

        return lobby;
    }

    public get(id: string): Lobby | undefined {
        return this.lobbies.get(id.toUpperCase());
    }

    public getAll(): Lobby[] {
        return Array.from(this.lobbies.values());
    }

    public join(id: string, name: string): Player {
        const lobby = this.get(id);

        if (!lobby) {
            throw new Error("Lobby not found");
        }

        if (lobby.status !== "waiting") {
            throw new Error("Game already started");
        }

        if (lobby.players.length >= lobby.settings.maxPlayers) {
            throw new Error("Lobby is full");
        }

        const player = this.createPlayer(name);

        lobby.players.push(player);

        return player;
    }

    public leave(id: string, playerId: string): boolean {
        const lobby = this.get(id);

        if (!lobby) {
            return false;
        }

        const index = lobby.players.findIndex(
            player => player.id === playerId
        );

        if (index === -1) {
            return false;
        }

        lobby.players.splice(index, 1);

        if (lobby.players.length === 0) {
            this.lobbies.delete(lobby.id);
        } else if (lobby.hostId === playerId) {
            lobby.hostId = lobby.players[0].id;
        }

        return true;
    }

    public delete(id: string): boolean {
        return this.lobbies.delete(id.toUpperCase());
    }
}

export const lobbyService = new LobbyService();