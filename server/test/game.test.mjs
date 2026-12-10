import assert from "node:assert/strict";
import { basename } from "node:path";
import { test } from "node:test";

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
        "answeredPlayerIds", "correctOptionId", "countryName", "endsAt",
        "id", "number", "optionIds", "startedAt"
    ]);
    assert.equal(round.correctOptionId, null);
    assert.equal(round.optionIds.length, 4);
    assert.equal(new Set(round.optionIds).size, 4);
    const codes = round.optionIds.map(id => basename(
        gameService.getRoundFlagPath(lobbyId, round.id, id),
        ".svg"
    ));
    assert.equal(new Set(codes).size, 4);
    const answerIndex = codes.findIndex(code =>
        countryService.getAll().some(country => country.code === code && country.name === round.countryName)
    );
    assert.notEqual(answerIndex, -1);
    return {
        correct: round.optionIds[answerIndex],
        wrong: round.optionIds[(answerIndex + 1) % 4]
    };
}

test("France's round excludes matching tricolors and duplicate distractors", t => {
    mockClock(t);
    const host = createLobby(t);
    host.lobby.settings.rounds = 1;
    const countries = new Map(countryService.getAll().map(country => [country.code, country]));
    const candidates = ["fr", "gf", "gp", "bl", "mf", "pm", "re", "wf", "yt", "nl", "bq", "ca", "jp"]
        .map(code => countries.get(code));
    t.mock.method(countryService, "getRandomCountries", amount => candidates.slice(0, amount));

    const round = gameService.start(host.lobby.id, host.playerId).currentRound;
    assert.equal(round.countryName, "France");
    const codes = round.optionIds.map(id => basename(
        gameService.getRoundFlagPath(host.lobby.id, round.id, id),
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
    assert.throws(() => gameService.submitGuess(lobby.id, host.playerId, first.id, "unknown"), /Invalid flag choice/);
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
    assert.notEqual(second.countryName, first.countryName);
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
