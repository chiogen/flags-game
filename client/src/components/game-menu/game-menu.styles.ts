import { css } from "lit";

export const gameMenuStyles = css`
    :host {
        display: block;

        --background: #0b111c;
        --surface: #182334;
        --border: #334155;
        --accent: #5eead4;
        --text: #e5edf8;
        --text-muted: #94a3b8;

        font-family: system-ui, sans-serif;
        color: var(--text);
    }

    * {
        box-sizing: border-box;
    }

    .menu {
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 32px 20px;

        background: radial-gradient(
            ellipse at 50% 0%,
            #20334b 0%,
            #101827 54%,
            var(--background) 100%
        );
    }

    .hero {
        text-align: center;
        margin-bottom: 32px;
    }

    .flags {
        display: flex;
        justify-content: center;
        gap: 18px;
        margin-bottom: 24px;
        font-size: 36px;
    }

    .flags span {
        display: inline-block;
        transition: transform 200ms ease;
    }

    .flags span:nth-child(odd) {
        transform: rotate(-10deg);
    }

    .flags span:nth-child(even) {
        transform: rotate(10deg);
    }

    .flags span:hover {
        transform: rotate(0deg) scale(1.2);
    }

    h1 {
        margin: 0;
        font-size: clamp(42px, 8vw, 64px);
        font-weight: 800;
        letter-spacing: -3px;
        line-height: 1.1;
    }

    h1 span {
        color: var(--accent);
    }

    .hero p {
        margin: 12px 0 0;
        font-size: 16px;
        color: var(--text-muted);
    }

    .panel {
        width: 100%;
        max-width: 400px;
        padding: 28px;

        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 20px;

        box-shadow: 0 16px 48px rgb(0 0 0 / 25%);
    }

    .field {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 12px;
    }

    label {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-muted);
    }

    input {
        width: 100%;
        min-height: 46px;
        padding: 12px 14px;

        background: #0e1725;
        border: 1px solid #405068;
        border-radius: 10px;

        color: var(--text);
        font: inherit;
        outline: none;

        transition:
            border-color 150ms ease,
            box-shadow 150ms ease;
    }

    input::placeholder {
        color: #64748b;
    }

    input:focus {
        border-color: var(--accent);
        box-shadow: 0 0 0 3px rgb(94 234 212 / 10%);
    }

    input:disabled {
        opacity: 0.6;
    }

    .lobby-code {
        text-align: center;
        text-transform: uppercase;
        letter-spacing: 6px;
        font-weight: 700;
        font-family: monospace;
        font-size: 18px;
    }

    .button {
        width: 100%;
        min-height: 46px;
        padding: 12px 16px;

        border: 1px solid transparent;
        border-radius: 10px;

        font: inherit;
        font-weight: 700;
        cursor: pointer;

        transition:
            background 150ms ease,
            transform 150ms ease,
            opacity 150ms ease;
    }

    .button:not(:disabled):hover {
        transform: translateY(-2px);
    }

    .button:not(:disabled):active {
        transform: translateY(0);
    }

    .button:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 4px;
    }

    .button:disabled {
        opacity: 0.45;
        cursor: not-allowed;
    }

    .primary {
        background: var(--accent);
        color: #123331;
    }

    .primary:not(:disabled):hover {
        background: #99f6e4;
    }

    .secondary {
        background: #29394d;
        border-color: #40526a;
        color: var(--text);
    }

    .secondary:not(:disabled):hover {
        background: #364961;
    }

    .hint {
        margin: 8px 0 0;
        color: var(--text-muted);
        font-size: 13px;
        text-align: center;
    }

    .separator {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 24px 0;

        color: var(--text-muted);
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 1px;
    }

    .separator::before,
    .separator::after {
        content: "";
        flex: 1;
        height: 1px;
        background: var(--border);
    }

    .error {
        margin-top: 16px;
        padding: 12px;

        background: rgb(239 68 68 / 10%);
        border: 1px solid rgb(239 68 68 / 30%);
        border-radius: 8px;

        color: #fca5a5;
        font-size: 13px;
        text-align: center;
    }

    footer {
        margin-top: 32px;
        text-align: center;
        color: var(--text-muted);
        font-size: 12px;
    }

    @media (max-width: 480px) {
        .panel {
            padding: 20px;
        }

        .flags {
            gap: 12px;
            font-size: 28px;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        * {
            transition: none !important;
        }
    }
`;
