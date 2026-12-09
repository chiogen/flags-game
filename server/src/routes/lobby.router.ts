import { Router } from "express";
import { lobbyService } from "../services/lobby.service.js";import { flagService } from "../services/flag.service.js";

export const lobbyRouter = Router();

// Create lobby
lobbyRouter.post("/", (req, res) => {
    const { name } = req.body;

    if (typeof name !== "string" || !name.trim()) {
        res.status(400).json({
            error: "Player name is required"
        });
        return;
    }

    const lobby = lobbyService.create(name.trim());

    res.status(201).json({
        lobby,
        playerId: lobby.hostId
    });
});

// Get lobby
lobbyRouter.get("/:id", (req, res) => {
    const lobby = lobbyService.get(req.params.id);

    if (!lobby) {
        res.status(404).json({
            error: "Lobby not found"
        });
        return;
    }

    res.json(lobby);
});

// Join lobby
lobbyRouter.post("/:id/join", (req, res) => {
    const { id } = req.params;
    const { name } = req.body;

    if (typeof name !== "string" || !name.trim()) {
        res.status(400).json({
            error: "Player name is required"
        });
        return;
    }

    if (!lobbyService.get(id)) {
        res.status(404).json({
            error: "Lobby not found"
        });
        return;
    }

    try {
        const player = lobbyService.join(id, name.trim());

        res.json({
            lobby: lobbyService.get(id),
            playerId: player.id
        });
    } catch (error) {
        res.status(409).json({
            error: error instanceof Error
                ? error.message
                : "Failed to join lobby"
        });
    }
});

// Leave lobby
lobbyRouter.post("/:id/leave", (req, res) => {
    const { id } = req.params;
    const { playerId } = req.body;

    if (typeof playerId !== "string") {
        res.status(400).json({
            error: "Player ID is required"
        });
        return;
    }

    if (!lobbyService.leave(id, playerId)) {
        res.status(404).json({
            error: "Lobby or player not found"
        });
        return;
    }

    res.sendStatus(204);
});


// Get flag
lobbyRouter.get("/:id/flag", (req, res) => {
    const lobby = lobbyService.get(req.params.id);

    if (!lobby || !lobby.currentCountryCode) {
        res.status(404).json({
            error: "No active round"
        });
        return;
    }

    const path = flagService.getFlagPath(
        lobby.currentCountryCode
    );

    if (!path) {
        res.sendStatus(404);
        return;
    }

    res.setHeader("Cache-Control", "no-store");
    res.sendFile(path);
});