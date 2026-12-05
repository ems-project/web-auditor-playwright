import type { ResourceContext, ResourceReport } from "./types.js";

export type ReportFinding = {
    type: string;
    category: string;
    code: string;
    message: string;
    data: string;
};

export type ExportedReport = ResourceReport & {
    errors: ReportFinding[];
    warnings: ReportFinding[];
};

/** Report enriched with the errors and warnings found for the resource; `data` is JSON-encoded. */
export function buildExportedReport(
    ctx: Pick<ResourceContext, "report" | "findings">,
): ExportedReport {
    const collect = (type: "error" | "warning"): ReportFinding[] =>
        ctx.findings
            .filter((finding) => finding.type === type)
            .map((finding) => ({
                type: finding.type,
                category: finding.category,
                code: finding.code,
                message: finding.message,
                data: finding.data === undefined ? "" : JSON.stringify(finding.data),
            }));

    return { ...ctx.report, errors: collect("error"), warnings: collect("warning") };
}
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
