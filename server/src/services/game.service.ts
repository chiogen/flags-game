import { randomInt, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";

import type {
    Game,
    GameRound,
    GuessResult,
    PublicGame
} from "../models/game.js";
import type { Lobby } from "../models/lobby.js";

import { countryService } from "./country.service.js";
import { flagService } from "./flag.service.js";
import { lobbyService } from "./lobby.service.js";

const REVEAL_DURATION = 5000;
const ALL_PLAYERS_REVEAL_DURATION = 2000;
const MAX_POINTS = 1000;
const MIN_POINTS = 100;

class GameService extends EventEmitter<{
    updated: [game: PublicGame];
}> {
    private readonly games = new Map<string, Game>();

    private readonly timers = new Map<
        string,
        ReturnType<typeof setTimeout>
    >();

    constructor() {
        super();
        lobbyService.on("deleted", lobbyId => this.dispose(lobbyId));
        lobbyService.on("updated", (lobby, reason) => {
            if (reason === "leave" && this.games.has(lobby.id)) {
                this.updateAfterAnswersChanged(lobby);
            }
        });
    }

    public start(
        lobbyId: string,
        playerId: string
    ): PublicGame {
        const lobby = lobbyService.get(lobbyId);

        if (!lobby) {
            throw new Error("Lobby not found");
        }

        if (lobby.hostId !== playerId) {
            throw new Error("Only the host can start the game");
        }

        if (lobby.status !== "waiting") {
            throw new Error("Lobby is not waiting");
        }

        if (this.games.has(lobby.id)) {
            throw new Error("Game already exists");
        }

        const { rounds, roundDuration } = lobby.settings;

        if (
            !Number.isInteger(roundDuration) ||
            roundDuration < 5 ||
            roundDuration > 300
        ) {
            throw new Error("Invalid round duration");
        }

        const countries =
            countryService.getRandomCountries(rounds);

        const game: Game = {
            lobbyId: lobby.id,
            phase: "round",
            countries,
            currentRoundIndex: -1,
            currentRound: null,
            nextRoundAt: null
        };

        for (const player of lobby.players) {
            player.score = 0;
        }

        this.games.set(lobby.id, game);
        lobbyService.setStatus(lobby, "playing");
        this.startNextRound(lobby.id);

        return this.getPublicState(lobby.id)!;
    }

    private startNextRound(lobbyId: string): void {
        const game = this.games.get(lobbyId);
        const lobby = lobbyService.get(lobbyId);

        this.clearTimer(lobbyId);

        if (!game || !lobby) {
            this.dispose(lobbyId);
            return;
        }

        game.currentRoundIndex++;

        if (game.currentRoundIndex >= game.countries.length) {
            this.finishGame(lobbyId);
            return;
        }

        const country = game.countries[game.currentRoundIndex];
        const options = countryService.getRandomCountries(4)
            .filter(candidate => candidate.code !== country.code)
            .slice(0, 3)
            .map(candidate => ({ id: randomUUID(), countryCode: candidate.code }));
        const correctOptionId = randomUUID();
        options.splice(randomInt(options.length + 1), 0, { id: correctOptionId, countryCode: country.code });
        const now = Date.now();

        game.phase = "round";
        game.nextRoundAt = null;

        game.currentRound = {
            id: randomUUID(),
            country,
            options,
            correctOptionId,
            startedAt: now,
            endsAt: now + lobby.settings.roundDuration * 1000,
            answers: []
        };

        const roundId = game.currentRound.id;

        this.setTimer(
            lobbyId,
            () => this.endRound(lobbyId, roundId),
            game.currentRound.endsAt - now
        );

        this.broadcast(lobbyId);
    }

    public submitGuess(
        lobbyId: string,
        playerId: string,
        roundId: string,
        optionId: string
    ): GuessResult {
        const lobby = lobbyService.get(lobbyId);

        if (!lobby) {
            throw new Error("Lobby not found");
        }

        const game = this.games.get(lobby.id);

        if (!game || !game.currentRound) {
            throw new Error("Game not found");
        }

        if (game.phase !== "round") {
            throw new Error("Round is not active");
        }

        const round = game.currentRound;

        if (round.id !== roundId) {
            throw new Error("Incorrect round ID");
        }

        const now = Date.now();

        if (now >= round.endsAt) {
            this.endRound(lobby.id, round.id);
            throw new Error("Round has expired");
        }

        const player = lobby.players.find(
            player => player.id === playerId
        );

        if (!player) {
            throw new Error("Player not found");
        }

        if (round.answers.some(
            answer => answer.playerId === playerId
        )) {
            throw new Error("You already picked a flag for this round");
        }

        if (typeof optionId !== "string" || !round.options.some(option => option.id === optionId)) {
            throw new Error("Invalid flag choice");
        }

        const correct = optionId === round.correctOptionId;
        const points = correct ? this.calculatePoints(round.startedAt, round.endsAt, now) : 0;

        player.score += points;

        round.answers.push({
            playerId,
            answeredAt: now,
            points
        });

        this.updateAfterAnswersChanged(lobby);

        return {
            correct,
            points
        };
    }

    private updateAfterAnswersChanged(lobby: Lobby): void {
        const game = this.games.get(lobby.id);
        const round = game?.currentRound;
        if (game?.phase === "round" && round && this.everyoneAnswered(lobby, round)) {
            this.endRound(lobby.id, round.id, ALL_PLAYERS_REVEAL_DURATION);
        } else {
            this.broadcast(lobby.id);
        }
    }

    private everyoneAnswered(lobby: Lobby, round: GameRound): boolean {
        return lobby.players.every(
            player => round.answers.some(
                answer => answer.playerId === player.id
            )
        );
    }

    private calculatePoints(
        startedAt: number,
        endsAt: number,
        answeredAt: number
    ): number {
        const duration = endsAt - startedAt;
        const remaining = endsAt - answeredAt;

        const ratio = Math.max(
            0,
            Math.min(1, remaining / duration)
        );

        return Math.round(
            MIN_POINTS +
            (MAX_POINTS - MIN_POINTS) * ratio
        );
    }

    private endRound(
        lobbyId: string,
        roundId: string,
        revealDuration = REVEAL_DURATION
    ): void {
        const game = this.games.get(lobbyId);

        if (
            !game ||
            game.phase !== "round" ||
            game.currentRound?.id !== roundId
        ) {
            return;
        }

        this.clearTimer(lobbyId);

        game.phase = "reveal";
        game.nextRoundAt = Date.now() + revealDuration;

        this.setTimer(
            lobbyId,
            () => this.startNextRound(lobbyId),
            revealDuration
        );

        this.broadcast(lobbyId);
    }

    private finishGame(lobbyId: string): void {
        this.clearTimer(lobbyId);

        const game = this.games.get(lobbyId);
        const lobby = lobbyService.get(lobbyId);

        if (!game || !lobby) {
            this.dispose(lobbyId);
            return;
        }

        game.phase = "finished";
        game.currentRound = null;
        game.nextRoundAt = null;

        lobbyService.setStatus(lobby, "finished");

        this.broadcast(lobbyId);
    }

    public getPublicState(
        lobbyId: string
    ): PublicGame | undefined {
        const lobby = lobbyService.get(lobbyId);

        if (!lobby) {
            return undefined;
        }

        const game = this.games.get(lobby.id);

        if (!game) {
            return undefined;
        }

        const round = game.currentRound;

        return {
            lobbyId: lobby.id,
            phase: game.phase,
            totalRounds: game.countries.length,

            players: lobby.players
                .map(player => ({ ...player }))
                .sort((a, b) => b.score - a.score),

            currentRound: round
                ? {
                    id: round.id,
                    number: game.currentRoundIndex + 1,
                    startedAt: round.startedAt,
                    endsAt: round.endsAt,
                    countryName: round.country.name,
                    optionIds: round.options.map(option => option.id),
                    correctOptionId: game.phase === "reveal" ? round.correctOptionId : null,
                    answeredPlayerIds: round.answers
                        .filter(answer => lobby.players.some(player => player.id === answer.playerId))
                        .map(answer => answer.playerId)
                }
                : null,

            nextRoundAt: game.nextRoundAt
        };
    }

    public getRoundFlagPath(
        lobbyId: string,
        roundId: string,
        optionId: string
    ): string | undefined {
        const lobby = lobbyService.get(lobbyId);
        const game = lobby && this.games.get(lobby.id);

        if (
            !game ||
            game.currentRound?.id !== roundId ||
            game.phase === "finished"
        ) {
            return undefined;
        }

        const option = game.currentRound.options.find(option => option.id === optionId);
        return option && flagService.getFlagPath(option.countryCode);
    }

    private broadcast(lobbyId: string): void {
        const state = this.getPublicState(lobbyId);

        if (state) {
            this.emit("updated", state);
        }
    }

    private setTimer(
        lobbyId: string,
        callback: () => void,
        duration: number
    ): void {
        this.clearTimer(lobbyId);

        this.timers.set(
            lobbyId,
            setTimeout(callback, Math.max(0, duration))
        );
    }

    private clearTimer(lobbyId: string): void {
        const timer = this.timers.get(lobbyId);

        if (timer !== undefined) {
            clearTimeout(timer);
            this.timers.delete(lobbyId);
        }
    }

    public dispose(lobbyId: string): void {
        lobbyId = lobbyId.toUpperCase();

        this.clearTimer(lobbyId);
        this.games.delete(lobbyId);
    }
}

export const gameService = new GameService();
