import { LitElement, html, css, nothing } from "lit";
import { getFlagUrl } from "../../services/flag.service.js";

export class FlagDisplay extends LitElement {
    static properties = {
        code: { type: String },
        src: { type: String }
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
    declare src: string;

    constructor() {
        super();
        this.code = "";
        this.src = "";
    }

    protected render() {
        const src = this.src || (this.code && getFlagUrl(this.code));
        if (!src) {
            return nothing;
        }

        return html`
            <img
                src=${src}
                alt="Country flag"
                draggable="false"
            />
        `;
    }
}

customElements.define("flag-display", FlagDisplay);
