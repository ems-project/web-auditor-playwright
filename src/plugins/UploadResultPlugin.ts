import crypto from "node:crypto";

import type { IPlugin, PluginPhase, ResourceContext } from "../engine/types.js";
import { BasePlugin } from "../engine/BasePlugin.js";
import { buildExportedReport } from "../engine/report.js";
import { ErrorUtils } from "../utils/ErrorUtils.js";

export const UID_PLACEHOLDER = "%uid%";

type FetchLike = (url: string, init: RequestInit) => Promise<Pick<Response, "ok" | "status">>;

export type UploadResultPluginOptions = {
    endpoint: string;
    headers?: Record<string, string>;
    retries?: number;
    timeoutMs?: number;
    retryDelayMs?: number;
    fetchImpl?: FetchLike;
};

class UploadError extends Error {
    constructor(
        message: string,
        readonly retryable: boolean,
    ) {
        super(message);
    }
}

export class UploadResultPlugin extends BasePlugin implements IPlugin {
    name = "upload-result";
    phases: PluginPhase[] = ["finally"];

    private readonly retries: number;
    private readonly timeoutMs: number;
    private readonly retryDelayMs: number;
    private readonly fetchImpl: FetchLike;

    constructor(private readonly options: UploadResultPluginOptions) {
        super();
        if (!options.endpoint.includes(UID_PLACEHOLDER)) {
            throw new Error(
                `UPLOAD_RESULT_ENDPOINT must contain the ${UID_PLACEHOLDER} placeholder`,
            );
        }
        this.retries = Math.max(0, options.retries ?? 1);
        this.timeoutMs = options.timeoutMs ?? 10000;
        this.retryDelayMs = options.retryDelayMs ?? 500;
        this.fetchImpl = options.fetchImpl ?? ((url, init) => fetch(url, init));
    }

    applies(): boolean {
        return true;
    }

    async run(_phase: PluginPhase, ctx: ResourceContext): Promise<void> {
        const targetUrl = ctx.report.url ?? ctx.finalUrl ?? ctx.url;
        const endpoint = this.buildEndpoint(targetUrl);
        const body = JSON.stringify(buildExportedReport(ctx));

        try {
            await this.uploadWithRetries(endpoint, body);
            this.register(ctx);
        } catch (error) {
            const message = ErrorUtils.errorMessage("Failed to upload the audit result", error);
            console.warn(`[${this.name}] ${targetUrl}: ${message}`);
            this.registerWarning(ctx, "plugins", "UPLOAD_RESULT_FAILED", message);
        }
    }

    static buildUid(url: string): string {
        return crypto.createHash("sha1").update(url).digest("hex");
    }

    buildEndpoint(url: string): string {
        return this.options.endpoint.split(UID_PLACEHOLDER).join(UploadResultPlugin.buildUid(url));
    }

    private async uploadWithRetries(endpoint: string, body: string): Promise<void> {
        let lastError: unknown;
        for (let attempt = 0; attempt <= this.retries; attempt += 1) {
            if (attempt > 0) {
                await new Promise((resolve) => setTimeout(resolve, this.retryDelayMs * attempt));
            }
            try {
                await this.upload(endpoint, body);
                return;
            } catch (error) {
                lastError = error;
                if (error instanceof UploadError && !error.retryable) {
                    break;
                }
            }
        }
        throw lastError;
    }

    private async upload(endpoint: string, body: string): Promise<void> {
        const response = await this.fetchImpl(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...this.options.headers },
            body,
            signal: AbortSignal.timeout(this.timeoutMs),
        });
        if (!response.ok) {
            const retryable =
                response.status >= 500 || response.status === 408 || response.status === 429;
            throw new UploadError(`Unexpected HTTP status ${response.status}`, retryable);
        }
    }

    includeInSummary(): boolean {
        return true;
    }

    isAuditPlugin(): boolean {
        return false;
    }
}
