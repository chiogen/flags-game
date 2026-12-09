import { LitElement, css, html } from "lit";

import "./components/game-menu/game-menu";

import type {
  Lobby,
  LobbyJoinResponse
} from "./models/lobby";

type Screen = "menu" | "lobby" | "game";

export class GameApp extends LitElement {
  static styles = css`
        :host {
            display: block;
            min-height: 100dvh;
        }
    `;

  static properties = {
    screen: { state: true },
    lobby: { state: true },
    playerId: { state: true }
  };

  declare private screen: Screen;
  declare private lobby: Lobby | null;
  declare private playerId: string | null;

  constructor() {
    super();

    this.screen = "menu";
    this.lobby = null;
    this.playerId = null;
  }

  private onLobbyEntered(
    event: CustomEvent<LobbyJoinResponse>
  ): void {
    this.lobby = event.detail.lobby;
    this.playerId = event.detail.playerId;
    this.screen = "lobby";
  }

  protected render() {
    switch (this.screen) {
      case "menu":
        return html`
          <game-menu @lobby-entered=${this.onLobbyEntered}></game-menu>
        `;

      case "lobby":
        return html`
          <h1>Lobby ${this.lobby?.id}</h1>
          <p>Waiting for players...</p>
        `;

      case "game":
        return html`
          <h1>Game in progress</h1>
        `;
    }
  }
}

customElements.define("game-app", GameApp);