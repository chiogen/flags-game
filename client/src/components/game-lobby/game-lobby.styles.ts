import { css } from "lit";

export const gameLobbyStyles = css`
    :host {
        display: block;
        color: #e5edf8;
        font-family: system-ui, sans-serif;
    }

    main {
        box-sizing: border-box;
        display: grid;
        place-items: center;
        min-height: 100dvh;
        padding: 1.25rem;
        background: radial-gradient(ellipse at top, var(--glow), var(--background) 75%);
    }

    section {
        box-sizing: border-box;
        width: min(100%, 30rem);
        padding: clamp(1rem, 5vw, 2rem);
        border: 1px solid var(--border);
        border-radius: 1.25rem;
        background: var(--surface);
    }

    h1 { margin: 0 0 1rem; }
    h2 { font-size: 1rem; margin: 1.5rem 0 0.5rem; }
    p { color: #b6c4d6; }
    .error { color: #fca5a5; }
    .label { display: block; color: #b6c4d6; font-size: 0.875rem; }

    .code {
        font: 700 1.5rem ui-monospace, monospace;
        letter-spacing: 0.12em;
        user-select: all;
    }

    .code-row, .actions, li {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.75rem;
    }

    .code-row { justify-content: space-between; }
    .actions { margin-top: 1.5rem; }
    ul { list-style: none; padding: 0; margin: 0; }
    li { padding: 0.6rem 0; border-bottom: 1px solid var(--border); }
    .name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .tag { color: #b6c4d6; font-size: 0.875rem; }
    .host { color: var(--accent); }

    button {
        min-height: 44px;
        padding: 0.65rem 1rem;
        font: inherit;
        font-weight: 600;
        color: inherit;
        background: var(--secondary);
        border: 1px solid #50647e;
        border-radius: 0.65rem;
        cursor: pointer;
    }

    .modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
    .modes button { padding: 0.65rem 0.4rem; overflow-wrap: anywhere; }
    .modes button[aria-pressed="true"] {
        color: var(--accent);
        background: var(--accent-dark);
        border-color: var(--accent);
        box-shadow: inset 0 0 0 1px var(--accent);
    }
    .mode-summary { font-size: 0.9rem; margin: 0.6rem 0 0; }
    .mode-summary strong { display: block; color: var(--accent); margin-bottom: 0.25rem; }

    button.primary { color: var(--accent-dark); background: var(--accent); border-color: var(--accent); }
    button:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
    button:disabled { opacity: 0.55; cursor: default; }
`;
