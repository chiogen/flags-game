import { LitElement, html, nothing } from "lit";

import { currentTheme, selectTheme, THEMES, type Theme } from "../../services/theme.service";
import { gameMenuStyles } from "./game-menu.styles.js";
import { createLobby, joinLobby } from "../../services/lobby.service";
import { saveSession } from "../../services/session.service";
import type { LobbyJoinResponse } from "../../models/lobby";

type LobbyEnteredDetail = Omit<LobbyJoinResponse, "sessionToken">;

export class GameMenu extends LitElement {
    static styles = gameMenuStyles;

    static properties = {
        theme: { state: true },
        playerName: { state: true },
        lobbyCode: { state: true },
        loading: { state: true },
        error: { state: true }
    };

    declare private theme: Theme;
    declare private playerName: string;
    declare private lobbyCode: string;
    declare private loading: "create" | "join" | null;
    declare private error: string | null;

    constructor() {
        super();

        this.theme = currentTheme;
        this.playerName = localStorage.getItem("playerName") ?? "";
        this.lobbyCode = "";
        this.loading = null;
        this.error = null;
    }

    private get canCreate(): boolean {
        return this.playerName.trim().length > 0
            && this.loading === null;
    }

    private get canJoin(): boolean {
        return this.canCreate
            && /^[A-HJ-NP-Z2-9]{6}$/.test(this.lobbyCode);
    }

    private onNameInput(event: Event): void {
        const input = event.target as HTMLInputElement;

        this.playerName = input.value;
        this.error = null;
    }

    private onCodeInput(event: Event): void {
        const input = event.target as HTMLInputElement;

        this.lobbyCode = input.value
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "")
            .slice(0, 6);

        input.value = this.lobbyCode;
        this.error = null;
    }

    private async handleCreate(): Promise<void> {
        if (!this.canCreate) {
            return;
        }

        await this.handleLobbyRequest(
            "create",
            () => createLobby(this.playerName.trim())
        );
    }

    private async handleJoin(): Promise<void> {
        if (!this.canJoin) {
            return;
        }

        await this.handleLobbyRequest(
            "join",
            () => joinLobby(
                this.lobbyCode,
                this.playerName.trim()
            )
        );
    }

    private async handleLobbyRequest(
        action: "create" | "join",
        request: () => Promise<LobbyJoinResponse>
    ): Promise<void> {
        this.loading = action;
        this.error = null;

        try {
            const { lobby, playerId, sessionToken } = await request();

            saveSession({
                lobbyId: lobby.id,
                playerId,
                sessionToken
            });

            localStorage.setItem(
                "playerName",
                this.playerName.trim()
            );

            this.dispatchEvent(
                new CustomEvent<LobbyEnteredDetail>("lobby-entered", {
                    detail: { lobby, playerId },
                    bubbles: true,
                    composed: true
                })
            );
        } catch (error) {
            this.error = error instanceof Error
                ? error.message
                : "An unexpected error occurred.";
        } finally {
            this.loading = null;
        }
    }

    private onKeyDown(event: KeyboardEvent): void {
        if (event.key === "Enter") {
            event.preventDefault();

            if (this.lobbyCode.length > 0) {
                void this.handleJoin();
            } else {
                void this.handleCreate();
            }
        }
    }

    protected render() {
        if (this.loading === "create") {
            return html`
                <main class="menu">
                    <div class="creating" role="status">
                        <div class="spinner" aria-hidden="true"></div>
                        <strong>Creating your lobby…</strong>
                        <p>This may take a moment while the server wakes up.</p>
                    </div>
                </main>
            `;
        }

        return html`
            <main class="menu">
                <header class="hero">
                    <div class="flags" aria-hidden="true">
                        <span>🇧🇷</span>
                        <span>🇯🇵</span>
                        <span>🇳🇵</span>
                        <span>🇸🇪</span>
                        <span>🇿🇦</span>
                    </div>

                    <h1>Flag<span>Quest</span></h1>

                    <p>How well do you know the world?</p>
                </header>

                <section class="panel">
                    <div class="field">
                        <label for="player-name">
                            Your display name
                        </label>

                        <input
                            id="player-name"
                            type="text"
                            placeholder="Enter your name"
                            maxlength="24"
                            autocomplete="nickname"
                            .value=${this.playerName}
                            ?disabled=${this.loading !== null}
                            @input=${this.onNameInput}
                            @keydown=${this.onKeyDown}
                        />
                    </div>

                    <button
                        class="button primary"
                        aria-describedby="lobby-create-hint"
                        ?disabled=${!this.canCreate}
                        @click=${this.handleCreate}
                    >
                        ＋ Create a lobby
                    </button>

                    <p id="lobby-create-hint" class="hint">
                        Creating a lobby may take longer after a period of inactivity while the server wakes up.
                    </p>

                    <div class="separator">
                        <span>OR JOIN YOUR FRIENDS</span>
                    </div>

                    <div class="field">
                        <label for="lobby-code">
                            Lobby code
                        </label>

                        <input
                            id="lobby-code"
                            class="lobby-code"
                            type="text"
                            placeholder="ABC234"
                            maxlength="6"
                            autocomplete="off"
                            spellcheck="false"
                            .value=${this.lobbyCode}
                            ?disabled=${this.loading !== null}
                            @input=${this.onCodeInput}
                            @keydown=${this.onKeyDown}
                        />
                    </div>

                    <button
                        class="button secondary"
                        ?disabled=${!this.canJoin}
                        @click=${this.handleJoin}
                    >
                        ${this.loading === "join"
                            ? "Joining lobby..."
                            : "Join lobby →"}
                    </button>

                    ${this.error
                        ? html`
                            <div class="error" role="alert">
                                ${this.error}
                            </div>
                        `
                        : nothing}
                </section>

                <fieldset class="themes">
                    <legend>Theme · <strong>${this.theme.name}</strong></legend>
                    ${THEMES.map(theme => html`
                        <input
                            type="radio"
                            name="theme"
                            aria-label=${theme.name}
                            title=${theme.name}
                            style="--swatch: ${theme.accent}"
                            .checked=${this.theme === theme}
                            @change=${() => {
                                this.theme = theme;
                                selectTheme(theme);
                            }}
                        />
                    `)}
                </fieldset>

                <footer>
                    Multiplayer geography quiz · Play with friends
                </footer>
            </main>
        `;
    }
}

customElements.define("game-menu", GameMenu);

declare global {
    interface HTMLElementTagNameMap {
        "game-menu": GameMenu;
    }

    interface HTMLElementEventMap {
        "lobby-entered": CustomEvent<LobbyEnteredDetail>;
    }
}
