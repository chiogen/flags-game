import type { Server } from "socket.io";

import type {
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
} from "./socket.events.js";

import { isLobbyId, isSessionToken, lobbyService } from "../services/lobby.service.js";
import { gameService } from "../services/game.service.js";
import { RateLimit } from "../services/rate-limit.service.js";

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
    const modeLimit = new RateLimit(12, 10_000);
    const guessLimit = new RateLimit(12, 10_000);
    lobbyService.on("updated", lobby => {
        io.to(lobby.id).emit("lobby:updated", lobby);
    });

    lobbyService.on("playerLeft", (lobbyId, playerId) => {
        const room = io.sockets.adapter.rooms.get(lobbyId);
        for (const socketId of room ?? []) {
            const socket = io.sockets.sockets.get(socketId);
            if (socket?.data.lobbyId === lobbyId && socket.data.playerId === playerId) {
                socket.data = {};
                void socket.leave(lobbyId);
                socket.emit("lobby:session-ended", lobbyId);
            }
        }
    });

    gameService.on("updated", game => {
        io.to(game.lobbyId).emit("game:updated", game);
    });

    io.on("connection", socket => {
        console.log(`Connected: ${socket.id}`);

        let subscribing = false;

        function requireMembership() {
            const { lobbyId, playerId } = socket.data;
            if (
                !lobbyId ||
                !playerId ||
                !lobbyService.get(lobbyId)?.players.some(player => player.id === playerId)
            ) {
                throw new Error("Not subscribed to a lobby");
            }

            return { lobbyId, playerId };
        }

        socket.on("lobby:subscribe", async (
            lobbyId,
            sessionToken,
            ack
        ) => {
            if (typeof ack !== "function") return;
            if (subscribing) {
                ack({ success: false, error: "Lobby subscription already in progress" });
                return;
            }

            subscribing = true;
            try {
                if (!isLobbyId(lobbyId) || !isSessionToken(sessionToken)) {
                    throw new Error("Invalid lobby credentials");
                }

                const lobby = lobbyService.get(lobbyId);
                const playerId = lobbyService.getSessionPlayerId(lobbyId, sessionToken);
                if (!lobby || !playerId) {
                    ack({ success: false, error: "Your lobby session has ended", code: "session-ended" });
                    return;
                }

                const previousLobbyId = socket.data.lobbyId;
                socket.data = {};
                if (previousLobbyId && previousLobbyId !== lobby.id) {
                    await socket.leave(previousLobbyId);
                }

                if (!socket.connected || lobbyService.getSessionPlayerId(lobby.id, sessionToken) !== playerId) {
                    await socket.leave(lobby.id);
                    ack({ success: false, error: "Your lobby session has ended", code: "session-ended" });
                    return;
                }

                socket.data = { lobbyId: lobby.id, playerId };
                await socket.join(lobby.id);

                if (!socket.connected || lobbyService.getSessionPlayerId(lobby.id, sessionToken) !== playerId) {
                    socket.data = {};
                    await socket.leave(lobby.id);
                    ack({ success: false, error: "Your lobby session has ended", code: "session-ended" });
                    return;
                }

                socket.emit("lobby:updated", lobby);
                const game = gameService.getPublicState(lobby.id);

                if (game) {
                    socket.emit("game:updated", game);
                }

                ack({
                    success: true,
                    data: lobby
                });
            } catch (error) {
                ack({
                    success: false,
                    error: getErrorMessage(error)
                });
            } finally {
                subscribing = false;
            }
        });

        socket.on("lobby:set-mode", (mode, ack) => {
            if (typeof ack !== "function") return;

            try {
                const { lobbyId, playerId } = requireMembership();
                if (modeLimit.consume(playerId)) {
                    throw new Error("Too many mode changes. Try again shortly.");
                }
                lobbyService.setMode(lobbyId, playerId, mode);
                ack({ success: true, data: null });
            } catch (error) {
                ack({ success: false, error: getErrorMessage(error) });
            }
        });

        socket.on("game:start", ack => {
            if (typeof ack !== "function") return;

            try {
                const { lobbyId, playerId } = requireMembership();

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
            optionId,
            ack
        ) => {
            if (typeof ack !== "function") return;

            try {
                const { lobbyId, playerId } = requireMembership();
                if (guessLimit.consume(playerId)) {
                    throw new Error("Too many guesses. Try again shortly.");
                }
                if (
                    typeof roundId !== "string" ||
                    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(roundId)
                ) {
                    throw new Error("Invalid round ID");
                }

                const result = gameService.submitGuess(
                    lobbyId,
                    playerId,
                    roundId,
                    optionId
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

            try {
                const { lobbyId } = requireMembership();
                const state = gameService.getPublicState(lobbyId);
                if (!state) {
                    throw new Error("Game not found");
                }

                ack({
                    success: true,
                    data: state
                });
            } catch (error) {
                ack({
                    success: false,
                    error: getErrorMessage(error)
                });
            }
        });

        socket.on("disconnect", () => {
            console.log(`Disconnected: ${socket.id}`);
        });
    });
}
