import assert from "node:assert/strict";
import { basename } from "node:path";
import { test } from "node:test";

import { isGameMode } from "../dist/modes/index.js";
import { countryService } from "../dist/services/country.service.js";
import { gameService } from "../dist/services/game.service.js";
import { lobbyService } from "../dist/services/lobby.service.js";
import { RateLimit } from "../dist/services/rate-limit.service.js";

const MINUTE = 60_000;

function createLobby(t, name = "Host") {
    const session = lobbyService.create(name);
    t.after(() => lobbyService.delete(session.lobby.id));
    return session;
}

function mockClock(t) {
    t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 100_000 });
    return t.mock.timers;
}

function inspectOptions(lobbyId, round) {
    assert.deepEqual(Object.keys(round).sort(), [
        "answeredPlayerIds", "correctOptionId", "endsAt",
        "id", "number", "options", "prompt", "startedAt"
    ]);
    assert.equal(round.correctOptionId, null);
    assert.deepEqual(round.prompt, { kind: "text", text: round.prompt.text });
    assert.equal(round.options.length, 4);
    for (const { id, content } of round.options) {
        assert.deepEqual(content, { kind: "flag", flagId: id });
    }
    assert.equal(new Set(round.options.map(option => option.id)).size, 4);
    const codes = round.options.map(({ content }) => basename(
        gameService.getRoundFlagPath(lobbyId, round.id, content.flagId),
        ".svg"
    ));
    assert.equal(new Set(codes).size, 4);
    const answerIndex = codes.findIndex(code =>
        countryService.getAll().some(country => country.code === code && country.name === round.prompt.text)
    );
    assert.notEqual(answerIndex, -1);
    return {
        correct: round.options[answerIndex].id,
        wrong: round.options[(answerIndex + 1) % 4].id
    };
}

test("lobbies default to the registered flag mode and reject unknown mode keys", t => {
    const { lobby, playerId } = createLobby(t);
    assert.equal(lobby.settings.mode, "guess-flag");
    assert.equal(isGameMode(lobby.settings.mode), true);
    for (const value of ["unknown", "constructor", "__proto__", null, 42]) {
        assert.equal(isGameMode(value), false);
    }
    assert.equal(gameService.start(lobby.id, playerId).mode, lobby.settings.mode);
});

test("only the current host can select a registered mode while waiting", t => {
    const { lobby, playerId, sessionToken } = createLobby(t);
    const guest = lobbyService.join(lobby.id, "Guest");
    const select = (player, mode) => lobbyService.setMode(lobby.id, player, mode);
    assert.throws(() => select(guest.playerId, "guess-country"), /Only the host/);
    assert.throws(() => select(playerId, "constructor"), /Unsupported/);
    assert.equal(lobby.settings.mode, "guess-flag");

    select(playerId, "guess-country");
    lobbyService.leave(lobby.id, sessionToken);
    assert.equal(lobby.settings.mode, "guess-country");
    assert.throws(() => select(playerId, "guess-flag"), /Only the host/);
    select(guest.playerId, "guess-flag");
    assert.equal(lobby.settings.mode, "guess-flag");
});

test("country mode uses a private flag prompt, four names and a locked mode", t => {
    const clock = mockClock(t);
    const { lobby, playerId } = createLobby(t);
    lobby.settings.rounds = 1;
    lobbyService.setMode(lobby.id, playerId, "guess-country");
    const game = gameService.start(lobby.id, playerId);
    assert.equal(game.mode, "guess-country");
    const change = () => lobbyService.setMode(lobby.id, playerId, "guess-flag");
    assert.throws(change, /waiting room/);

    const round = game.currentRound;
    const { flagId } = round.prompt;
    assert.deepEqual(round.prompt, { kind: "flag", flagId });
    assert.equal(round.correctOptionId, null);
    assert.equal("flags" in round, false);
    assert.equal(round.options.length, 4);
    assert.equal(new Set(round.options.map(option => option.content.text)).size, 4);
    assert.ok(round.options.every(option => option.content.kind === "text"));
    const code = basename(gameService.getRoundFlagPath(lobby.id, round.id, flagId), ".svg");
    const country = countryService.getAll().find(country => country.code === code);
    const correct = round.options.find(option => option.content.text === country.name);
    assert.throws(() => gameService.submitGuess(lobby.id, playerId, round.id, flagId), /Invalid choice/);
    assert.deepEqual(gameService.submitGuess(lobby.id, playerId, round.id, correct.id), {
        correct: true, points: 1000
    });
    assert.equal(gameService.getPublicState(lobby.id).currentRound.correctOptionId, correct.id);
    clock.tick(2000);
    assert.throws(change, /waiting room/);
    assert.equal(gameService.start(lobby.id, playerId).mode, "guess-country");
});

test("France's round excludes matching tricolors and duplicate distractors", t => {
    mockClock(t);
    const host = createLobby(t);
    host.lobby.settings.rounds = 1;
    const countries = new Map(countryService.getAll().map(country => [country.code, country]));
    const candidates = ["fr", "gf", "gp", "bl", "mf", "pm", "re", "wf", "yt", "nl", "bq", "ca", "jp"]
        .map(code => countries.get(code));
    t.mock.method(countryService, "getRandomCountries", amount => candidates.slice(0, amount));

    const round = gameService.start(host.lobby.id, host.playerId).currentRound;
    assert.equal(round.prompt.text, "France");
    const codes = round.options.map(({ content }) => basename(
        gameService.getRoundFlagPath(host.lobby.id, round.id, content.flagId),
        ".svg"
    ));
    assert.deepEqual(codes.sort(), ["ca", "fr", "jp", "nl"]);
});

test("only the host starts and each player scores once before advancing", t => {
    const clock = mockClock(t);
    const host = createLobby(t);
    const { lobby } = host;
    lobby.settings.rounds = 2;
    const guest = lobbyService.join(lobby.id, "Guest");
    assert.throws(() => gameService.start(lobby.id, guest.playerId), /Only the host/);

    const first = gameService.start(lobby.id, host.playerId).currentRound;
    const { correct, wrong } = inspectOptions(lobby.id, first);
    assert.throws(() => gameService.submitGuess(lobby.id, "unknown", first.id, correct), /Player not found/);
    assert.throws(() => gameService.submitGuess(lobby.id, host.playerId, first.id, "unknown"), /Invalid choice/);
    clock.tick(15_000);
    assert.deepEqual(gameService.submitGuess(lobby.id, host.playerId, first.id, correct), {
        correct: true, points: 550
    });
    assert.equal(gameService.getPublicState(lobby.id).phase, "round");
    assert.throws(() => gameService.submitGuess(lobby.id, host.playerId, first.id, wrong), /already picked/);
    assert.deepEqual(gameService.submitGuess(lobby.id, guest.playerId, first.id, wrong), {
        correct: false, points: 0
    });
    const reveal = gameService.getPublicState(lobby.id);
    assert.equal(reveal.phase, "reveal");
    assert.equal(reveal.currentRound.correctOptionId, correct);
    assert.equal(reveal.nextRoundAt - Date.now(), 2000);
    clock.tick(2000);

    const second = gameService.getPublicState(lobby.id).currentRound;
    assert.notEqual(second.prompt.text, first.prompt.text);
    assert.deepEqual(second.answeredPlayerIds, []);
    assert.equal(gameService.getRoundFlagPath(lobby.id, first.id, correct), undefined);
    const secondChoices = inspectOptions(lobby.id, second);
    assert.throws(() => gameService.submitGuess(lobby.id, host.playerId, first.id, correct), /Incorrect round ID/);
    clock.setTime(second.endsAt);
    assert.throws(() => gameService.submitGuess(lobby.id, host.playerId, second.id, secondChoices.correct), /expired/);
    assert.equal(gameService.getPublicState(lobby.id).phase, "reveal");
    clock.tick(5000);
    const finished = gameService.getPublicState(lobby.id);
    assert.equal(finished.phase, "finished");
    assert.equal(finished.currentRound, null);
    assert.deepEqual(finished.players.map(player => player.score), [550, 0]);

    assert.throws(() => gameService.start(lobby.id, guest.playerId), /Only the host/);
    const rematch = gameService.start(lobby.id, host.playerId);
    assert.equal(rematch.lobbyId, lobby.id);
    assert.equal(rematch.phase, "round");
    assert.equal(rematch.currentRound.number, 1);
    assert.notEqual(rematch.currentRound.id, first.id);
    assert.deepEqual(rematch.currentRound.answeredPlayerIds, []);
    assert.deepEqual(rematch.players.map(player => player.score), [0, 0]);
    assert.throws(() => gameService.start(lobby.id, host.playerId), /already in progress/);
});

test("leaving revokes credentials, transfers the host, and resolves a waiting round", t => {
    mockClock(t);
    const host = createLobby(t);
    const other = createLobby(t, "Other lobby");
    const { lobby } = host;
    const guest = lobbyService.join(lobby.id, "Guest");
    assert.equal(lobbyService.leave(lobby.id, host.playerId), false);
    assert.equal(lobbyService.leave(lobby.id, other.sessionToken), false);

    const round = gameService.start(lobby.id, host.playerId).currentRound;
    const { correct } = inspectOptions(lobby.id, round);
    gameService.submitGuess(lobby.id, guest.playerId, round.id, correct);
    assert.equal(lobbyService.leave(lobby.id, host.sessionToken), true);
    assert.equal(lobbyService.getSessionPlayerId(lobby.id, host.sessionToken), undefined);
    assert.equal(lobby.hostId, guest.playerId);
    assert.equal(gameService.getPublicState(lobby.id).phase, "reveal");

    assert.equal(lobbyService.leave(lobby.id, guest.sessionToken), true);
    assert.equal(lobbyService.get(lobby.id), undefined);
    assert.equal(gameService.getRoundFlagPath(lobby.id, round.id, correct), undefined);
});

test("waiting and finished lobbies expire while active games are kept", t => {
    const clock = mockClock(t);
    const waiting = createLobby(t);
    const playing = createLobby(t);
    const finished = createLobby(t);
    gameService.start(playing.lobby.id, playing.playerId);
    finished.lobby.settings.rounds = 1;
    const round = gameService.start(finished.lobby.id, finished.playerId).currentRound;
    const { correct } = inspectOptions(finished.lobby.id, round);
    gameService.submitGuess(finished.lobby.id, finished.playerId, round.id, correct);
    clock.tick(2000);
    assert.equal(finished.lobby.status, "finished");
    const finishedAt = Date.now();
    const waitingDeadline = waiting.lobby.createdAt + 60 * MINUTE;
    lobbyService.expireIdle(finishedAt + 30 * MINUTE - 1);
    assert.ok(lobbyService.get(finished.lobby.id));
    lobbyService.expireIdle(finishedAt + 30 * MINUTE);
    assert.equal(lobbyService.get(finished.lobby.id), undefined);
    assert.equal(lobbyService.getSessionPlayerId(finished.lobby.id, finished.sessionToken), undefined);

    lobbyService.expireIdle(waitingDeadline);
    assert.equal(lobbyService.get(waiting.lobby.id), undefined);
    assert.ok(lobbyService.get(playing.lobby.id));
});

test("rate limit windows isolate callers and reset at the boundary", () => {
    const limit = new RateLimit(2, 10_000);
    assert.equal(limit.consume("player", 100), 0);
    assert.equal(limit.consume("player", 100), 0);
    assert.equal(limit.consume("player", 101), 10);
    assert.equal(limit.consume("other", 101), 0);
    assert.equal(limit.consume("player", 10_099), 1);
    assert.equal(limit.consume("player", 10_100), 0);
});

test("a successful join renews a waiting lobby's expiration", t => {
    const clock = mockClock(t);
    const host = createLobby(t);
    const originalDeadline = host.lobby.createdAt + 60 * MINUTE;
    clock.tick(10 * MINUTE);
    lobbyService.join(host.lobby.id, "Guest");
    lobbyService.expireIdle(originalDeadline);
    assert.ok(lobbyService.get(host.lobby.id));
    lobbyService.expireIdle(originalDeadline + 10 * MINUTE);
    assert.equal(lobbyService.get(host.lobby.id), undefined);
});
