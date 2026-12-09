const API_URL = "http://localhost:3000/api";

export class ApiError extends Error {
    public readonly status: number;
    constructor(
        message: string,
        status: number
    ) {
        super(message);
        this.status = status;
        this.name = "ApiError";
    }
}

export async function apiRequest<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    const headers = new Headers(options.headers);

    if (options.body) {
        headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers
    });

    if (!response.ok) {
        const body = await response.json().catch(() => null);

        throw new ApiError(
            body?.error ?? response.statusText,
            response.status
        );
    }

    if (response.status === 204) {
        return undefined as T;
    }

    return await response.json() as T;
}