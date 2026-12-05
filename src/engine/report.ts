import type { ResourceContext, ResourceReport } from "./types.js";
import { TimeUtils } from "../utils/TimeUtils.js";

export function createInitialReport(
    ctx: Pick<ResourceContext, "url" | "status" | "mime">,
): ResourceReport {
    return {
        url: ctx.url,
        redirected: false,
        host: null,
        base_url: null,
        timestamp: TimeUtils.toLocalIso(),
        is_web: false,
        status_code: ctx.status ?? null,
        message: null,
        mimetype: ctx.mime ?? null,
        meta_title: null,
        title: null,
        locale: null,
        links: [],
        description: null,
        content: null,
        size: null,
    };
}
