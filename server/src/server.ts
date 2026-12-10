import "dotenv/config";

import cors from "cors";
import express from "express";
import type { ErrorRequestHandler } from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { flagRouter } from "./routes/flag.router.js";
import { lobbyRouter } from "./routes/lobby.router.js";
import { lobbyService } from "./services/lobby.service.js";
import { RateLimit } from "./services/rate-limit.service.js";
import type {
    ClientToServerEvents,
    InterServerEvents,
    ServerToClientEvents,
    SocketData
} from "./sockets/socket.events.js";

import { registerGameSockets } from "./sockets/game.socket.js";

const port = Number(process.env.PORT ?? 3000);
const frontendUrl = process.env.FRONTEND_URL
    ?? "http://localhost:5173";

const app = express();
const server = createServer(app);
const apiLimit = new RateLimit(600, 60_000);
const lobbyMutationLimit = new RateLimit(60, 60_000);

const handleJsonError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (error instanceof Error && "type" in error) {
        if (error.type === "entity.parse.failed") {
            res.status(400).json({ error: "Invalid JSON request body" });
            return;
        }

        if (error.type === "entity.too.large") {
            res.status(413).json({ error: "Request body is too large" });
            return;
        }
    }

    next(error);
};

app.use(cors({
    origin: frontendUrl
}));

app.use("/api", (req, res, next) => {
    const address = req.socket.remoteAddress ?? "unknown";
    const mutation = req.method === "POST";
    const retryAfter = apiLimit.consume(address) || (mutation ? lobbyMutationLimit.consume(address) : 0);
    if (retryAfter) {
        res.set("Retry-After", String(retryAfter)).status(429).json({ error: "Too many requests. Try again shortly." });
        return;
    }

    next();
});

app.use(express.json());
app.use(handleJsonError);
app.use("/api/lobbies", lobbyRouter);
app.use("/api/flags", flagRouter);

// WebSocket events

const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
>(server, {
    cors: {
        origin: frontendUrl
    }
});

registerGameSockets(io);
setInterval(() => lobbyService.expireIdle(), 60_000).unref();


// REST API

app.get("/api/health", (req, res) => {
    res.json({
        status: "ok"
    });
});
// Start server

server.listen(port, "0.0.0.0", () => {
    const address = server.address();
    console.log(`Server running on port ${address && typeof address === "object" ? address.port : port}`);
});
