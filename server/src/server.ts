import "dotenv/config";

import cors from "cors";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { flagRouter } from "./routes/flag.router.js";
import { lobbyRouter } from "./routes/lobby.router.js";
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

app.use(cors({
    origin: frontendUrl
}));

app.use(express.json());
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


// REST API

app.get("/api/health", (req, res) => {
    res.json({
        status: "ok"
    });
});
// Start server

server.listen(port, "0.0.0.0", () => {
    console.log(`Server running on port ${port}`);
});