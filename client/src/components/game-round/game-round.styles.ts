import { css } from "lit";

export const gameRoundStyles = css`
    :host {
        display: block;
        color: #e5edf8;
        font-family: system-ui, sans-serif;
    }

    main {
        box-sizing: border-box;
        min-height: 100dvh;
        padding: clamp(0.75rem, 4vw, 2rem);
        background: radial-gradient(ellipse at top, var(--glow), var(--background) 75%);
    }

    .layout {
        max-width: 62rem;
        margin: 0 auto;
        display: grid;
        grid-template-columns: minmax(0, 3fr) minmax(15rem, 2fr);
        gap: 1rem;
        align-items: start;
    }

    .layout[data-finished] {
        max-width: 32rem;
        grid-template-columns: minmax(0, 1fr);
    }

    section, aside {
        min-width: 0;
        padding: clamp(1rem, 3vw, 1.5rem);
        border: 1px solid var(--border);
        border-radius: 1.25rem;
        background: var(--surface);
    }

    h1, h2, p { margin: 0; }
    h1 { font-size: clamp(1.25rem, 4vw, 1.8rem); }
    h2 { font-size: 1.2rem; }
    p { margin-top: 0.75rem; color: #b6c4d6; }

    .round-header, li, .actions {
        display: flex;
        align-items: center;
        gap: 0.75rem;
    }

    .round-header, li { justify-content: space-between; }
    .time, strong { white-space: nowrap; font-variant-numeric: tabular-nums; }
    .time { color: var(--accent); font-weight: 700; }
    progress { width: 100%; height: 0.65rem; margin-top: 0.65rem; accent-color: var(--accent); }
    .prompt {
        margin-top: 1.25rem;
        color: #e5edf8;
        font-size: 2.3rem;
        text-align: center;
        overflow-wrap: anywhere;
    }
    .prompt flag-display { max-width: 20rem; margin-inline: auto; }
    .reveal { color: var(--accent); }

    .choices {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: clamp(0.5rem, 2vw, 1rem);
        margin-top: 1rem;
    }

    button {
        box-sizing: border-box;
        min-height: 44px;
        padding: 0.65rem 0.85rem;
        border: 1px solid #50647e;
        border-radius: 0.65rem;
        background: var(--secondary);
        color: inherit;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
    }

    .choice { overflow-wrap: anywhere; min-width: 0; padding: 0.5rem; border-width: 2px; background: var(--field); }
    .primary { color: var(--accent-dark); background: var(--accent); border-color: var(--accent); }
    .choice span { display: block; margin-top: 0.35rem; font-size: 0.875rem; }
    .choice[data-picked] { border-color: #94a3b8; }
    .choice[data-correct] { border-color: var(--accent); color: var(--accent); }

    @media (hover: hover) and (pointer: fine) {
        .choice:not(:disabled):hover { border-color: var(--accent); background: var(--secondary); }
    }

    button:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
    button:disabled { cursor: default; }
    button:not(.choice):disabled { opacity: 0.6; }

    ol { list-style: none; margin: 0.75rem 0 0; padding: 0; }
    li { padding: 0.65rem 0; border-bottom: 1px solid var(--border); }
    .player { min-width: 0; overflow-wrap: anywhere; }
    small { color: #b6c4d6; }
    .correct { color: var(--accent); }
    .error { color: #fca5a5; }
    .actions { margin-top: 1rem; flex-wrap: wrap; }

    @media (max-width: 640px) {
        .layout { grid-template-columns: minmax(0, 1fr); }
    }
`;
