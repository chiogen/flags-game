import { LitElement, html, nothing, type PropertyValues } from "lit";
import { keyed } from "lit/directives/keyed.js";
import type { LobbyConnection } from "../game-lobby/game-lobby";
import type { GuessResult, PublicGame, PublicRound } from "../../models/game";
import { getRoundFlagUrl } from "../../services/flag.service";
import "./flag-display";
import { gameRoundStyles } from "./game-round.styles";

export interface GuessIntent {
    roundId: string;
    guess: string;
}

export type GuessFeedback = { roundId: string } & (
    { result: GuessResult } | { error: string }
);

export class GameRound extends LitElement {
    static styles = gameRoundStyles;

    static properties = {
        game: { attribute: false },
        playerId: { attribute: false },
        connection: { attribute: false },
        leaving: { attribute: false },
        error: { attribute: false },
        pendingGuess: { attribute: false },
        feedback: { attribute: false },
        guess: { state: true },
        now: { state: true }
    };

    declare game: PublicGame | null;
    declare playerId: string;
    declare connection: LobbyConnection;
    declare leaving: boolean;
    declare error: string | null;
    declare pendingGuess: string | null;
    declare feedback: GuessFeedback | null;
    declare private guess: string;
    declare private now: number;

    private clock: number | undefined;

    constructor() {
        super();
        this.game = null;
        this.playerId = "";
        this.connection = "connecting";
        this.leaving = false;
        this.error = null;
        this.pendingGuess = null;
        this.feedback = null;
        this.guess = "";
        this.now = Date.now();
    }

    connectedCallback(): void {
        super.connectedCallback();
        this.now = Date.now();
        this.updateClock();
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.stopClock();
    }

    protected willUpdate(changed: PropertyValues<this>): void {
        if (changed.has("game")) {
            if (changed.get("game")?.currentRound?.id !== this.game?.currentRound?.id) {
                this.guess = "";
            }
            this.now = Date.now();
        }
    }

    protected updated(): void {
        this.updateClock();
    }

    private updateClock(): void {
        if (!this.isConnected || !this.game?.currentRound || this.game.phase === "finished") {
            this.stopClock();
        } else if (this.clock === undefined) {
            this.clock = window.setInterval(() => { this.now = Date.now(); }, 100);
        }
    }

    private stopClock(): void {
        window.clearInterval(this.clock);
        this.clock = undefined;
    }

    private canGuess(round: PublicRound, now: number): boolean {
        return this.game?.phase === "round" &&
            this.connection === "ready" &&
            !this.leaving &&
            now < round.endsAt &&
            !round.answeredPlayerIds.includes(this.playerId);
    }

    private onGuessInput(event: Event): void {
        this.guess = (event.target as HTMLInputElement).value;
    }

    private onGuess(event: SubmitEvent): void {
        event.preventDefault();

        const round = this.game?.currentRound;
        const guess = this.guess.trim();
        if (!round || !guess || !this.canGuess(round, Date.now()) || this.pendingGuess === round.id) {
            return;
        }

        this.dispatchEvent(new CustomEvent<GuessIntent>("round-guess", {
            detail: { roundId: round.id, guess }, bubbles: true, composed: true
        }));
        this.guess = "";
    }

    private renderFeedback(round: PublicRound) {
        const feedback = this.feedback?.roundId === round.id ? this.feedback : null;
        if (feedback && "result" in feedback && feedback.result.correct) {
            return html`<p class="correct">Correct! +${feedback.result.points} points.</p>`;
        }

        if (round.answeredPlayerIds.includes(this.playerId)) {
            return html`<p class="correct">Correct! Your guess is recorded.</p>`;
        }

        if (feedback && "error" in feedback) {
            return html`<p class="error">${feedback.error}</p>`;
        }

        if (feedback && this.game?.phase === "round" && this.now < round.endsAt) {
            return html`<p class="error">Incorrect. Try again.</p>`;
        }

        return nothing;
    }

    private renderRound(game: PublicGame, round: PublicRound) {
        const revealing = game.phase === "reveal";
        const deadline = revealing ? game.nextRoundAt : round.endsAt;
        const remaining = Math.max(0, (deadline ?? this.now) - this.now);
        const seconds = Math.ceil(remaining / 1000);
        const canGuess = this.canGuess(round, this.now);
        const pending = this.pendingGuess === round.id;

        return html`
            <section class="round" aria-labelledby="round-heading">
                <header class="round-header">
                    <h1 id="round-heading">Round ${round.number} of ${game.totalRounds}</h1>
                    ${!revealing ? html`<span class="time">${seconds} s</span>` : nothing}
                </header>
                ${!revealing ? html`
                    <progress
                        aria-label="Time remaining"
                        max=${round.endsAt - round.startedAt}
                        value=${Math.min(remaining, round.endsAt - round.startedAt)}
                    ></progress>
                ` : nothing}

                ${keyed(round.id, html`
                    <flag-display .src=${getRoundFlagUrl(game.lobbyId, round.id)}></flag-display>
                `)}

                ${revealing ? html`
                    <div class="reveal">
                        <p>The flag was</p>
                        <h2>${game.revealedCountry?.name}</h2>
                        <p>${round.number === game.totalRounds ? "Final scores" : "Next round"} in ${seconds} s</p>
                    </div>
                ` : html`
                    <form @submit=${this.onGuess}>
                        <label for="guess">Which country is this?</label>
                        <div class="guess-row">
                            <input
                                id="guess"
                                type="text"
                                maxlength="100"
                                autocomplete="off"
                                spellcheck="false"
                                .value=${this.guess}
                                ?disabled=${!canGuess}
                                @input=${this.onGuessInput}
                            />
                            <button class="primary" type="submit"
                                ?disabled=${!canGuess || pending || !this.guess.trim()}>
                                ${pending ? "Sending…" : "Guess"}
                            </button>
                        </div>
                    </form>
                    ${remaining === 0 ? html`<p role="status">Time’s up.</p>` : nothing}
                `}
                <div role="status">${this.renderFeedback(round)}</div>
            </section>
        `;
    }

    protected render() {
        const game = this.game;
        if (!game) {
            return nothing;
        }

        const finished = game.phase === "finished";
        const round = game.currentRound;
        return html`
            <main>
                <div class="layout" ?data-finished=${finished}>
                    ${round ? this.renderRound(game, round) : nothing}
                    <aside aria-labelledby="score-heading">
                        ${finished
                            ? html`<h1 id="score-heading">Final scores</h1>`
                            : html`<h2 id="score-heading">Leaderboard</h2>`}
                        <ol>
                            ${game.players.map(player => html`
                                <li>
                                    <span class="player">
                                        ${player.name}
                                        ${player.id === this.playerId ? html`<small> (you)</small>` : nothing}
                                        ${round?.answeredPlayerIds.includes(player.id)
                                            ? html`<small class="correct"> · Correct</small>`
                                            : nothing}
                                    </span>
                                    <strong>${player.score} <small>pts</small></strong>
                                </li>
                            `)}
                        </ol>
                        ${this.connection === "connecting" || this.connection === "subscribing"
                            ? html`<p role="status">Reconnecting…</p>`
                            : nothing}
                        ${this.error ? html`<p role="alert" class="error">${this.error}</p>` : nothing}
                        <div class="actions">
                            ${this.connection === "retry" ? html`
                                <button type="button" ?disabled=${this.leaving} @click=${() =>
                                    this.dispatchEvent(new CustomEvent("lobby-retry", { bubbles: true, composed: true }))
                                }>Retry connection</button>
                            ` : nothing}
                            <button type="button" ?disabled=${this.leaving} @click=${() =>
                                this.dispatchEvent(new CustomEvent("lobby-leave", { bubbles: true, composed: true }))
                            }>${this.leaving ? "Leaving…" : "Leave lobby"}</button>
                        </div>
                    </aside>
                </div>
            </main>
        `;
    }
}

customElements.define("game-round", GameRound);
