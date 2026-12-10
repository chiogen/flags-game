import { LitElement, html, nothing } from "lit";
import type { Lobby } from "../../models/lobby";
import { gameLobbyStyles } from "./game-lobby.styles";

export type LobbyConnection = "connecting" | "subscribing" | "ready" | "retry";

export class GameLobby extends LitElement {
    static styles = gameLobbyStyles;

    static properties = {
        lobby: { attribute: false },
        lobbyId: { attribute: false },
        playerId: { attribute: false },
        heading: { attribute: false },
        connection: { attribute: false },
        action: { attribute: false },
        error: { attribute: false },
        copyMessage: { state: true }
    };

    declare lobby: Lobby | null;
    declare lobbyId: string;
    declare playerId: string;
    declare heading: string;
    declare connection: LobbyConnection;
    declare action: "start" | "leave" | null;
    declare error: string | null;
    declare private copyMessage: string;

    constructor() {
        super();
        this.lobby = null;
        this.lobbyId = "";
        this.playerId = "";
        this.heading = "Waiting room";
        this.connection = "connecting";
        this.action = null;
        this.error = null;
        this.copyMessage = "";
    }

    private async copyCode(): Promise<void> {
        try {
            await navigator.clipboard.writeText(this.lobbyId);
            this.copyMessage = "Lobby code copied.";
        } catch {
            this.copyMessage = "Copy unavailable. Select the lobby code to copy it.";
        }
    }

    private dispatchAction(name: "lobby-start" | "lobby-leave" | "lobby-retry"): void {
        this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true }));
    }

    protected render() {
        const lobby = this.lobby;
        const isHost = lobby?.hostId === this.playerId;
        const waiting = lobby?.status === "waiting";

        return html`
            <main>
                <section aria-labelledby="lobby-heading">
                    <h1 id="lobby-heading">${this.heading}</h1>
                    <div class="code-row">
                        <div>
                            <span class="label">Lobby code</span>
                            <span class="code">${this.lobbyId}</span>
                        </div>
                        <button type="button" @click=${this.copyCode}>Copy code</button>
                    </div>
                    <div role="status">${this.copyMessage}</div>

                    ${lobby ? html`
                        <h2>Players (${lobby.players.length}/${lobby.settings.maxPlayers})</h2>
                        <ul>
                            ${lobby.players.map(player => html`
                                <li>
                                    <span class="name">${player.name}</span>
                                    ${player.id === this.playerId ? html`<span class="tag">You</span>` : nothing}
                                    ${player.id === lobby.hostId ? html`<span class="tag host">Host</span>` : nothing}
                                </li>
                            `)}
                        </ul>
                    ` : nothing}

                    ${this.connection === "connecting" || this.connection === "subscribing"
                        ? html`<p role="status">Connecting to the lobby…</p>`
                        : nothing}
                    ${this.error ? html`<p class="error" role="alert">${this.error}</p>` : nothing}
                    ${waiting && !isHost && this.connection === "ready"
                        ? html`<p role="status">Waiting for the host to start.</p>`
                        : nothing}

                    <div class="actions">
                        ${waiting && isHost ? html`
                            <button
                                type="button"
                                class="primary"
                                ?disabled=${this.connection !== "ready" || this.action !== null}
                                @click=${() => this.dispatchAction("lobby-start")}
                            >${this.action === "start" ? "Starting…" : "Start game"}</button>
                        ` : nothing}
                        ${this.connection === "retry" ? html`
                            <button
                                type="button"
                                ?disabled=${this.action !== null}
                                @click=${() => this.dispatchAction("lobby-retry")}
                            >Retry connection</button>
                        ` : nothing}
                        <button
                            type="button"
                            ?disabled=${this.action !== null}
                            @click=${() => this.dispatchAction("lobby-leave")}
                        >${this.action === "leave" ? "Leaving…" : "Leave lobby"}</button>
                    </div>
                </section>
            </main>
        `;
    }
}

customElements.define("game-lobby", GameLobby);
