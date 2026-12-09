export interface Country {
    code: string;
    name: string;
    capital: string;
    continent: string;
    iso: boolean;
    aliases?: string[];
}