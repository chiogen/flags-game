import { css } from "lit";

export const gameMenuStyles = css`
    :host {
        display: block;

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
            var(--glow) 0%,
            var(--midpoint) 54%,
            var(--background) 100%
        );
    }

    .creating {
        text-align: center;
        font-size: 24px;
    }

    .spinner {
        width: 48px;
        height: 48px;
        margin: 0 auto 20px;
        border: 4px solid var(--border);
        border-top-color: var(--accent);
        border-radius: 50%;
    }

    @media (prefers-reduced-motion: no-preference) {
        .spinner {
            animation: spin 900ms linear infinite;
        }
    }

    @keyframes spin {
        to { transform: rotate(360deg); }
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

    .hero p,
    .creating p {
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

    .field input {
        width: 100%;
        min-height: 46px;
        padding: 12px 14px;

        background: var(--field);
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

    .field input:focus {
        border-color: var(--accent);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 10%, transparent);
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
        color: var(--accent-dark);
    }

    .primary:not(:disabled):hover {
        background: var(--accent-hover);
    }

    .secondary {
        background: var(--secondary);
        border-color: #40526a;
        color: var(--text);
    }

    .secondary:not(:disabled):hover {
        background: var(--secondary-hover);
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

    .themes {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 4px;
        margin: 24px 0 0;
        padding: 0;
        border: 0;
        min-width: 0;
    }

    .themes legend {
        margin: 0 auto 6px;
        font-size: 13px;
        color: var(--text-muted);
    }

    .themes strong { color: var(--accent); }

    .themes input {
        appearance: none;
        width: 30px;
        min-height: 30px;
        margin: 0;
        padding: 0;
        border: 4px solid transparent;
        border-radius: 50%;
        background: var(--swatch) content-box;
        cursor: pointer;
        box-shadow: none;
    }

    .themes input:checked { box-shadow: inset 0 0 0 3px var(--background), 0 0 0 2px var(--swatch); }
    .themes input:focus-visible { outline: 2px solid var(--text); outline-offset: 3px; }

    @media (forced-colors: active) {
        .themes input { appearance: auto; }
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
