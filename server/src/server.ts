import "dotenv/config";

import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { lobbyRouter } from "./routes/lobby.router.js";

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

const io = new Server(server, {
    cors: {
        origin: frontendUrl
    }
});

// REST API

app.get("/api/health", (req, res) => {
    res.json({
        status: "ok"
    });
});

// WebSocket events

io.on("connection", (socket) => {
    console.log(`Client connected: ${socket.id}`);

    socket.on("disconnect", () => {
        console.log(`Client disconnected: ${socket.id}`);
    });
});

// Start server

server.listen(port, "0.0.0.0", () => {
    console.log(`Server running on port ${port}`);
});