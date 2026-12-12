import { isGameMode } from "../modes/index.js";
import { Router } from "express";
import { isLobbyId, isSessionToken, lobbyService } from "../services/lobby.service.js";
import { gameService } from "../services/game.service.js";

export const lobbyRouter = Router();

function getPlayerName(value: unknown): string | undefined {
    if (typeof value !== "string") {
        return undefined;
    }

    const name = value.trim();
    return name.length >= 1 && name.length <= 24 ? name : undefined;
}

lobbyRouter.param("id", (_req, res, next, id: unknown) => {
    if (!isLobbyId(id)) {
        res.status(400).json({ error: "Invalid lobby code" });
        return;
    }

    next();
});

// Create lobby
lobbyRouter.post("/", (req, res) => {
    const name = getPlayerName(req.body?.name);

    if (!name) {
        res.status(400).json({
            error: "Player name must be 1 to 24 characters"
        });
        return;
    }

    const mode: unknown = req.body?.mode;
    if (mode !== undefined && !isGameMode(mode)) {
        res.status(400).json({ error: "Unsupported game mode" });
        return;
    }

    const result = lobbyService.create(name, mode);
    res.set("Cache-Control", "no-store").status(201).json(result);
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
    const name = getPlayerName(req.body?.name);

    if (!name) {
        res.status(400).json({
            error: "Player name must be 1 to 24 characters"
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
        const result = lobbyService.join(id, name);
        res.set("Cache-Control", "no-store").json(result);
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
    const sessionToken: unknown = req.body?.sessionToken;

    if (!isSessionToken(sessionToken)) {
        res.status(400).json({
            error: "A valid session token is required"
        });
        return;
    }

    if (!lobbyService.leave(id, sessionToken)) {
        res.status(403).json({
            error: "Invalid lobby session"
        });
        return;
    }

    res.sendStatus(204);
});


// Get flag
lobbyRouter.get("/:id/rounds/:roundId/flags/:flagId", (req, res) => {
    const { id, roundId, flagId } = req.params;

    const path = gameService.getRoundFlagPath(id, roundId, flagId);

    if (!path) {
        res.status(404).json({
            error: "Round flag not found"
        });

        return;
    }

    res.sendFile(path, {
        cacheControl: false,
        lastModified: false,
        headers: {
            "Cache-Control": "no-store"
        }
    });
});
