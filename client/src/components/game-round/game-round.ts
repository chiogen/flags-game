import { LitElement, html, nothing, type PropertyValues } from "lit";
import { keyed } from "lit/directives/keyed.js";
import type { LobbyConnection } from "../game-lobby/game-lobby";
import type { GuessResult, PublicGame, PublicRound, QuestionContent } from "../../models/game";
import { getRoundFlagUrl } from "../../services/flag.service";
import "./flag-display";
import { gameRoundStyles } from "./game-round.styles";

export interface GuessIntent {
    roundId: string;
    optionId: string;
}

export type GuessFeedback = { roundId: string } & (
    { optionId: string; result: GuessResult } | { error: string }
);

export class GameRound extends LitElement {
    static styles = gameRoundStyles;

    static properties = {
        game: { attribute: false },
        playerId: { attribute: false },
        connection: { attribute: false },
        leaving: { attribute: false },
        starting: { attribute: false },
        isHost: { attribute: false },
        error: { attribute: false },
        pendingGuess: { attribute: false },
        feedback: { attribute: false },
        now: { state: true }
    };

    declare game: PublicGame | null;
    declare playerId: string;
    declare connection: LobbyConnection;
    declare leaving: boolean;
    declare starting: boolean;
    declare isHost: boolean;
    declare error: string | null;
    declare pendingGuess: string | null;
    declare feedback: GuessFeedback | null;
    declare private now: number;

    private clock: number | undefined;

    constructor() {
        super();
        this.game = null;
        this.playerId = "";
        this.connection = "connecting";
        this.leaving = false;
        this.starting = false;
        this.isHost = false;
        this.error = null;
        this.pendingGuess = null;
        this.feedback = null;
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

    private pickOption(optionId: string): void {
        const round = this.game?.currentRound;
        if (!round || !this.canGuess(round, Date.now()) || this.pendingGuess === round.id) {
            return;
        }

        this.dispatchEvent(new CustomEvent<GuessIntent>("round-guess", {
            detail: { roundId: round.id, optionId }, bubbles: true, composed: true
        }));
    }

    private renderFeedback(round: PublicRound) {
        const feedback = this.feedback?.roundId === round.id ? this.feedback : null;
        if (feedback && "result" in feedback) {
            return feedback.result.correct
                ? html`<p class="correct">Correct! +${feedback.result.points} points.</p>`
                : html`<p class="error">Incorrect. No points this round.</p>`;
        }

        if (round.answeredPlayerIds.includes(this.playerId)) {
            return html`<p>Your choice is locked in.</p>`;
        }

        if (feedback && "error" in feedback) {
            return html`<p class="error">${feedback.error}</p>`;
        }

        return nothing;
    }

    private renderContent(lobbyId: string, roundId: string, content: QuestionContent) {
        if (content.kind === "text") {
            return content.text;
        }

        return html`<flag-display .src=${getRoundFlagUrl(lobbyId, roundId, content.flagId)}></flag-display>`;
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

                <h2 class="prompt">${this.renderContent(game.lobbyId, round.id, round.prompt)}</h2>
                ${!revealing ? html`
                    <p role="status">${round.answeredPlayerIds.length} of ${game.players.length} players have picked.</p>
                ` : nothing}
                ${keyed(round.id, html`
                    <div class="choices" role="group" aria-label="Answer choices">
                        ${round.options.map(({ id: optionId, content }, index) => {
                            const label = content.kind === "flag" ? `Flag ${index + 1}` : content.text;
                            const correct = revealing && round.correctOptionId === optionId;
                            const picked = this.feedback?.roundId === round.id &&
                                "optionId" in this.feedback && this.feedback.optionId === optionId;
                            return html`
                                <button
                                    type="button"
                                    class="choice"
                                    aria-label="${label}${correct ? ", correct answer" : ""}${picked ? ", your choice" : ""}"
                                    ?disabled=${!canGuess || pending}
                                    ?data-correct=${correct}
                                    ?data-picked=${picked}
                                    @click=${() => this.pickOption(optionId)}
                                >
                                    ${this.renderContent(game.lobbyId, round.id, content)}
                                    ${correct || picked || content.kind === "flag"
                                        ? html`<span>${correct ? "Correct answer" : picked ? "Your choice" : label}</span>`
                                        : nothing}
                                </button>
                            `;
                        })}
                    </div>
                `)}

                ${revealing ? html`
                    <p class="reveal" role="status">The correct answer is highlighted.
                        ${round.number === game.totalRounds ? "Final scores" : "Next round"} in ${seconds} s.</p>
                ` : nothing}
                ${pending ? html`<p role="status">Submitting your choice…</p>` : nothing}
                ${!revealing && remaining === 0 ? html`<p role="status">Time’s up.</p>` : nothing}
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
                                            ? html`<small> · Picked</small>`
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
                            ${finished && this.isHost ? html`
                                <button
                                    class="primary"
                                    type="button"
                                    ?disabled=${this.connection !== "ready" || this.leaving || this.starting}
                                    @click=${() =>
                                        this.dispatchEvent(new CustomEvent("lobby-start", { bubbles: true, composed: true }))
                                    }
                                >${this.starting ? "Restarting…" : "Restart game"}</button>
                            ` : nothing}
                            ${this.connection === "retry" ? html`
                                <button type="button" ?disabled=${this.leaving} @click=${() =>
                                    this.dispatchEvent(new CustomEvent("lobby-retry", { bubbles: true, composed: true }))
                                }>Retry connection</button>
                            ` : nothing}
                            <button type="button" ?disabled=${this.leaving || this.starting} @click=${() =>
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
