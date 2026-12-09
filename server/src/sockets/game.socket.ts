import type { Server } from "socket.io";

import type {
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
} from "./socket.events.js";

import { lobbyService } from "../services/lobby.service.js";
import { gameService } from "../services/game.service.js";

export type GameServer = Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
>;

function getErrorMessage(error: unknown): string {
    return error instanceof Error
        ? error.message
        : "An unexpected error occurred";
}

export function registerGameSockets(io: GameServer): void {
    gameService.on("updated", game => {
        io.to(game.lobbyId).emit("game:updated", game);
    });

    io.on("connection", socket => {
        console.log(`Connected: ${socket.id}`);

        socket.on("lobby:subscribe", async (
            lobbyId,
            playerId,
            ack
        ) => {
            if (typeof ack !== "function") return;

            try {
                if (
                    typeof lobbyId !== "string" ||
                    typeof playerId !== "string"
                ) {
                    throw new Error("Invalid lobby credentials");
                }

                const lobby = lobbyService.get(lobbyId);

                if (!lobby) {
                    throw new Error("Lobby not found");
                }

                const player = lobby.players.find(
                    player => player.id === playerId
                );

                if (!player) {
                    throw new Error("Player not found");
                }

                if (socket.data.lobbyId) {
                    await socket.leave(socket.data.lobbyId);
                }

                await socket.join(lobby.id);

                socket.data.lobbyId = lobby.id;
                socket.data.playerId = player.id;

                ack({
                    success: true,
                    data: lobby
                });

                io.to(lobby.id).emit("lobby:updated", lobby);

                const game = gameService.getPublicState(
                    lobby.id
                );

                if (game) {
                    socket.emit("game:updated", game);
                }
            } catch (error) {
                ack({
                    success: false,
                    error: getErrorMessage(error)
                });
            }
        });

        socket.on("game:start", ack => {
            if (typeof ack !== "function") return;

            try {
                const { lobbyId, playerId } = socket.data;

                if (!lobbyId || !playerId) {
                    throw new Error("Not subscribed to a lobby");
                }

                const game = gameService.start(
                    lobbyId,
                    playerId
                );

                ack({
                    success: true,
                    data: game
                });
            } catch (error) {
                ack({
                    success: false,
                    error: getErrorMessage(error)
                });
            }
        });

        socket.on("game:guess", (
            roundId,
            guess,
            ack
        ) => {
            if (typeof ack !== "function") return;

            try {
                const { lobbyId, playerId } = socket.data;

                if (!lobbyId || !playerId) {
                    throw new Error("Not subscribed to a lobby");
                }

                const result = gameService.submitGuess(
                    lobbyId,
                    playerId,
                    roundId,
                    guess
                );

                ack({
                    success: true,
                    data: result
                });
            } catch (error) {
                ack({
                    success: false,
                    error: getErrorMessage(error)
                });
            }
        });

        socket.on("game:state", ack => {
            if (typeof ack !== "function") return;

            const lobbyId = socket.data.lobbyId;

            const state = lobbyId
                ? gameService.getPublicState(lobbyId)
                : undefined;

            if (!state) {
                ack({
                    success: false,
                    error: "Game not found"
                });
                return;
            }

            ack({
                success: true,
                data: state
            });
        });

        socket.on("disconnect", () => {
            console.log(`Disconnected: ${socket.id}`);
        });
    });
}