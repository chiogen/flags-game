import { LitElement, html, css } from "lit";
import { getFlagUrl } from "../../services/flag.service.js";

export class FlagDisplay extends LitElement {
    static properties = {
        code: { type: String }
    };

    static styles = css`
        :host {
            display: block;
        }

        img {
            display: block;
            width: 100%;
            max-width: 400px;
            aspect-ratio: 4 / 3;
            object-fit: contain;
            border-radius: 8px;
        }
    `;

    declare code: string;

    constructor() {
        super();
        this.code = "";
    }

    protected render() {
        return html`
            <img
                src=${getFlagUrl(this.code)}
                alt="Country flag"
            />
        `;
    }
}

customElements.define("flag-display", FlagDisplay);