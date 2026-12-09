import { Router } from "express";
import { flagService } from "../services/flag.service.js";

export const flagRouter = Router();

// Get all available country codes
flagRouter.get("/", (_req, res) => {
    res.json(flagService.getAvailableCodes());
});

// Get a specific flag
flagRouter.get("/:code", (req, res) => {
    const path = flagService.getFlagPath(req.params.code);

    if (!path) {
        res.status(404).json({
            error: "Flag not found"
        });
        return;
    }

    res.sendFile(path, {
        maxAge: "7d"
    });
});