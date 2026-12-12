import { LitElement, css, html, nothing } from "lit";

import "./components/game-menu/game-menu";
import "./components/game-lobby/game-lobby";
import "./components/game-round/game-round";

import type { GameMode, PublicGame } from "./models/game";
import type { GuessFeedback, GuessIntent } from "./components/game-round/game-round";
import type { Lobby } from "./models/lobby";
import { ApiError } from "./services/api.service";
import { LobbySessionEndedError, setLobbyMode, startGame, submitGuess, subscribeToLobby } from "./services/game.service";
import { leaveLobby } from "./services/lobby.service";
import { clearSession, getSession, type PlayerSession } from "./services/session.service";
import { connectSocket, disconnectSocket, socket } from "./services/socket.service";

import type { LobbyAction, LobbyConnection } from "./components/game-lobby/game-lobby";

export class GameApp extends LitElement {
    static styles = css`
        :host {
            display: block;
            min-height: 100dvh;
        }

        .menu-notice {
            margin: 0;
            padding: 1rem;
            text-align: center;
            color: #e5edf8;
            background: var(--surface);
            font-family: system-ui, sans-serif;
        }
    `;

    static properties = {
        session: { state: true },
        lobby: { state: true },
        game: { state: true },
        connection: { state: true },
        action: { state: true },
        error: { state: true },
        pendingGuess: { state: true },
        guessFeedback: { state: true }
    };

    declare private session: PlayerSession | null;
    declare private lobby: Lobby | null;
    declare private game: PublicGame | null;
    declare private connection: LobbyConnection;
    declare private action: LobbyAction;
    declare private error: string | null;
    declare private pendingGuess: string | null;
    declare private guessFeedback: GuessFeedback | null;

    private subscriptionAttempt = 0;

    constructor() {
        super();
        this.session = null;
        this.lobby = null;
        this.game = null;
        this.connection = "connecting";
        this.action = null;
        this.error = null;
        this.pendingGuess = null;
        this.guessFeedback = null;
    }

    connectedCallback(): void {
        super.connectedCallback();
        socket.on("connect", this.onConnect);
        socket.on("disconnect", this.onDisconnect);
        socket.on("connect_error", this.onConnectError);
        socket.on("lobby:updated", this.onLobbyUpdated);
        socket.on("lobby:session-ended", this.onSessionEnded);
        socket.on("game:updated", this.onGameUpdated);
        this.session = getSession();
        if (this.session) {
            this.connectToLobby();
        }
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        socket.off("connect", this.onConnect);
        socket.off("disconnect", this.onDisconnect);
        socket.off("connect_error", this.onConnectError);
        socket.off("lobby:updated", this.onLobbyUpdated);
        socket.off("lobby:session-ended", this.onSessionEnded);
        socket.off("game:updated", this.onGameUpdated);
        this.subscriptionAttempt++;
        this.connection = "connecting";
        this.action = null;
        this.lobby = null;
        this.game = null;
        this.pendingGuess = null;
        this.guessFeedback = null;
        this.session = null;
        disconnectSocket();
    }

    private onLobbyEntered(event: HTMLElementEventMap["lobby-entered"]): void {
        this.session = getSession();
        this.lobby = event.detail.lobby;
        this.error = null;
        this.connectToLobby();
    }

    private connectToLobby(): void {
        if (socket.connected) {
            void this.subscribe();
        } else {
            this.connection = "connecting";
            connectSocket();
        }
    }

    private onConnect = (): void => {
        void this.subscribe();
    };

    private onDisconnect = (): void => {
        this.subscriptionAttempt++;
        this.connection = socket.active ? "connecting" : "retry";
    };

    private onConnectError = (): void => {
        if (this.session) {
            this.connection = socket.active ? "connecting" : "retry";
            this.error = "Could not connect to the lobby.";
        }
    };

    private onLobbyUpdated = (lobby: Lobby): void => {
        if (this.session?.lobbyId === lobby.id) {
            this.lobby = lobby;
        }
    };

    private onGameUpdated = (game: PublicGame): void => {
        if (this.session?.lobbyId === game.lobbyId) {
            if (this.game?.currentRound?.id !== game.currentRound?.id) {
                this.pendingGuess = null;
                this.guessFeedback = null;
            }
            this.game = game;
        }
    };

    private onSessionEnded = (lobbyId: string): void => {
        if (this.session?.lobbyId === lobbyId) {
            this.returnToMenu(this.action === "leave" ? null : "Your lobby session has ended.");
        }
    };

    private async subscribe(): Promise<void> {
        const session = this.session;
        if (!session || this.connection === "subscribing") {
            return;
        }

        const attempt = ++this.subscriptionAttempt;
        this.connection = "subscribing";
        this.error = null;
        try {
            await subscribeToLobby(session.lobbyId, session.sessionToken);
            if (attempt === this.subscriptionAttempt) {
                this.connection = "ready";
            }
        } catch (error) {
            if (attempt !== this.subscriptionAttempt) {
                return;
            }

            if (error instanceof LobbySessionEndedError) {
                this.returnToMenu(error.message);
            } else {
                this.connection = "retry";
                this.error = error instanceof Error ? error.message : "Could not join the live lobby.";
            }
        }
    }

    private retryConnection(): void {
        this.error = null;
        this.connectToLobby();
    }

    private onStart(): Promise<void> {
        return this.runHostAction("start", startGame);
    }

    private onModeChange(event: CustomEvent<GameMode>): Promise<void> {
        return this.runHostAction("mode", () => setLobbyMode(event.detail));
    }

    private async runHostAction(action: "start" | "mode", run: () => Promise<unknown>): Promise<void> {
        const session = this.session;
        const status = this.lobby?.status;
        if (!session || this.action || this.connection !== "ready" || !socket.connected ||
            (status !== "waiting" && !(action === "start" && status === "finished")) || this.lobby?.hostId !== session.playerId) {
            return;
        }

        this.action = action;
        this.error = null;
        try {
            await run();
        } catch (error) {
            if (this.session === session && this.lobby?.status === status) {
                this.error = error instanceof Error ? error.message : "Could not complete the lobby action.";
            }
        } finally {
            if (this.session === session) {
                this.action = null;
            }
        }
    }

    private async onLeave(): Promise<void> {
        const session = this.session;
        if (!session || this.action) {
            return;
        }

        this.action = "leave";
        this.error = null;
        try {
            await leaveLobby(session.lobbyId, session.sessionToken);
            if (this.session === session) {
                this.returnToMenu(null);
            }
        } catch (error) {
            if (this.session !== session) {
                return;
            }

            if (error instanceof ApiError && error.status === 403) {
                this.returnToMenu(null);
            } else {
                this.error = error instanceof Error ? error.message : "Could not leave the lobby.";
                this.action = null;
            }
        }
    }

    private async onGuess(event: CustomEvent<GuessIntent>): Promise<void> {
        const { roundId, optionId } = event.detail;
        const session = this.session;
        const round = this.game?.currentRound;
        if (!session || this.connection !== "ready" || !socket.connected || this.action ||
            this.game?.phase !== "round" || round?.id !== roundId ||
            round.answeredPlayerIds.includes(session.playerId) || this.pendingGuess === roundId) {
            return;
        }

        this.pendingGuess = roundId;
        this.guessFeedback = null;
        try {
            const result = await submitGuess(roundId, optionId);
            if (this.session === session && this.game?.currentRound?.id === roundId) {
                this.guessFeedback = { roundId, optionId, result };
            }
        } catch (error) {
            if (this.session === session && this.game?.currentRound?.id === roundId &&
                !this.game.currentRound.answeredPlayerIds.includes(session.playerId)) {
                this.guessFeedback = {
                    roundId,
                    error: error instanceof Error ? error.message : "Could not submit your guess."
                };
            }
        } finally {
            if (this.session === session && this.pendingGuess === roundId) {
                this.pendingGuess = null;
            }
        }
    }

    private returnToMenu(message: string | null): void {
        this.subscriptionAttempt++;
        this.session = null;
        this.lobby = null;
        this.game = null;
        this.pendingGuess = null;
        this.guessFeedback = null;
        this.action = null;
        this.error = message;
        this.connection = "connecting";
        clearSession();
        disconnectSocket();
    }

    protected render() {
        if (!this.session) {
            return html`
                ${this.error ? html`<p class="menu-notice" role="status">${this.error}</p>` : nothing}
                <game-menu @lobby-entered=${this.onLobbyEntered}></game-menu>
            `;
        }

        if (this.game) {
            return html`
                <game-round
                    .game=${this.game}
                    .playerId=${this.session.playerId}
                    .connection=${this.connection}
                    .leaving=${this.action === "leave"}
                    .starting=${this.action === "start"}
                    .isHost=${this.lobby?.hostId === this.session.playerId}
                    .error=${this.error}
                    .pendingGuess=${this.pendingGuess}
                    .feedback=${this.guessFeedback}
                    @round-guess=${this.onGuess}
                    @lobby-start=${this.onStart}
                    @lobby-leave=${this.onLeave}
                    @lobby-retry=${this.retryConnection}
                ></game-round>
            `;
        }

        const heading = this.lobby?.status === "playing" || this.lobby?.status === "finished"
            ? "Loading game…"
            : "Waiting room";

        return html`
            <game-lobby
                .lobby=${this.lobby}
                .lobbyId=${this.session.lobbyId}
                .playerId=${this.session.playerId}
                .heading=${heading}
                .connection=${this.connection}
                .action=${this.action}
                @lobby-mode-change=${this.onModeChange}
                .error=${this.error}
                @lobby-start=${this.onStart}
                @lobby-leave=${this.onLeave}
                @lobby-retry=${this.retryConnection}
            ></game-lobby>
        `;
    }
}

customElements.define("game-app", GameApp);
