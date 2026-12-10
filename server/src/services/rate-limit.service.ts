interface RequestWindow {
    count: number;
    resetsAt: number;
}

export class RateLimit {
    private readonly windows = new Map<string, RequestWindow>();
    private readonly limit: number;
    private readonly windowMs: number;
    private nextSweep = 0;

    constructor(limit: number, windowMs: number) {
        this.limit = limit;
        this.windowMs = windowMs;
    }

    // Returns the number of seconds to wait, or zero when the request is allowed.
    public consume(key: string, now = Date.now()): number {
        if (now >= this.nextSweep) {
            for (const [id, window] of this.windows) {
                if (window.resetsAt <= now) {
                    this.windows.delete(id);
                }
            }
            this.nextSweep = now + this.windowMs;
        }

        let window = this.windows.get(key);
        if (!window || window.resetsAt <= now) {
            window = { count: 0, resetsAt: now + this.windowMs };
            this.windows.set(key, window);
        }

        if (window.count >= this.limit) {
            return Math.ceil((window.resetsAt - now) / 1000);
        }

        window.count++;
        return 0;
    }
}
