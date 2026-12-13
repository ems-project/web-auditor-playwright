import type { Page } from "playwright";
export function normalizeUrl(u: string): string {
    const url = new URL(u);
    url.hash = "";
    return url.toString();
}

export function parseMime(contentType?: string): string | undefined {
    if (!contentType) return undefined;
    return contentType.split(";")[0].trim().toLowerCase();
}

export function parseRetryAfterMs(value?: string, now = Date.now()): number | undefined {
    if (!value) return undefined;
    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
    const date = Date.parse(trimmed);
    return Number.isNaN(date) ? undefined : Math.max(0, date - now);
}

export function isSameOrigin(a: string, b: string): boolean {
    return new URL(a).origin === new URL(b).origin;
}

export function normalizeHost(value: string): string {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
        throw new Error("Host value cannot be empty");
    }

    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
        return new URL(trimmed).host.toLowerCase();
    }

    return new URL(`https://${trimmed}`).host.toLowerCase();
}

export function isAllowedHost(url: string, allowedHosts: Iterable<string>): boolean {
    const host = new URL(url).host.toLowerCase();
    for (const allowedHost of allowedHosts) {
        if (host === allowedHost.toLowerCase()) {
            return true;
        }
    }
    return false;
}

export function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getStatusMessage(status?: number): string | null {
    if (!status) return null;

    const map: Record<number, string> = {
        200: "OK",
        201: "Created",
        202: "Accepted",
        204: "No Content",
        206: "Partial Content",
        207: "Multi-Status",
        208: "Already Reported",
        226: "IM Used",
        300: "Multiple Choices",
        301: "Moved Permanently",
        302: "Found",
        303: "See Other",
        304: "Not Modified",
        305: "Use Proxy",
        307: "Temporary Redirect",
        308: "Permanent Redirect",
        400: "Bad Request",
        401: "Unauthorized",
        403: "Forbidden",
        404: "Not Found",
        405: "Method Not Allowed",
        406: "Not Acceptable",
        407: "Proxy Authentication Required",
        408: "Request Timeout",
        409: "Conflict",
        410: "Gone",
        411: "Length Required",
        412: "Precondition Failed",
        413: "Payload Too Large",
        414: "URI Too Long",
        415: "Unsupported Media Type",
        416: "Range Not Satisfiable",
        417: "Expectation Failed",
        418: "I'm a teapot",
        421: "Misdirected Request",
        422: "Unprocessable Entity",
        423: "Locked",
        424: "Failed Dependency",
        425: "Too Early",
        426: "Upgrade Required",
        428: "Precondition Required",
        429: "Too Many Requests",
        431: "Request Header Fields Too Large",
        451: "Unavailable For Legal Reasons",
        499: "Client Closed Request",
        500: "Internal Server Error",
        501: "Not Implemented",
        502: "Bad Gateway",
        503: "Service Unavailable",
        504: "Gateway Timeout",
        505: "HTTP Version Not Supported",
        506: "Variant Also Negotiates",
        507: "Insufficient Storage",
        508: "Loop Detected",
        509: "Not Extended",
        511: "Network Authentication Required",
    };

    return map[status] ?? null;
}

export type AnimationWaitResult = {
    stable: boolean;
    maxRunningAnimations: number;
};

export async function waitForAnimations(
    page: Page,
    timeout = 5000,
    idleTime = 300,
): Promise<AnimationWaitResult> {
    return page.evaluate(
        async ({ timeout, idleTime }) => {
            const start = performance.now();
            let idleSince: number | null = null;
            let maxRunningAnimations = 0;

            while (performance.now() - start < timeout) {
                const running = document
                    .getAnimations()
                    .filter(
                        (animation) =>
                            (animation.pending || animation.playState === "running") &&
                            animation.playbackRate !== 0,
                    );
                maxRunningAnimations = Math.max(maxRunningAnimations, running.length);

                // Infinite animations never settle: they are counted but not awaited
                const finite = running.filter((animation) =>
                    Number.isFinite(animation.effect?.getComputedTiming().endTime),
                );

                const now = performance.now();

                if (finite.length === 0) {
                    idleSince ??= now;

                    if (now - idleSince >= idleTime) {
                        return { stable: true, maxRunningAnimations };
                    }
                } else {
                    idleSince = null;
                }

                await new Promise((resolve) => setTimeout(resolve, 50));
            }

            return { stable: false, maxRunningAnimations };
        },
        { timeout, idleTime },
    );
}
