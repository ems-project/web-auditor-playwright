import type { Finding, ResourceContext, ResourceReport } from "./types.js";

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

const CONSOLE_FINDINGS: Record<string, { key: "errors" | "warnings"; label: string }> = {
    CONSOLE_ERRORS_DETECTED: { key: "errors", label: "error" },
    CONSOLE_WARNINGS_DETECTED: { key: "warnings", label: "warning" },
};

const withoutFragment = (url: string): string => url.split("#")[0];

/**
 * Console findings are consolidated over the whole audit. Keep only the messages whose
 * `location.url` is the finding's own URL, and drop the finding when none remain.
 */
export function restrictToOwnLocation<
    T extends { code: string; message: string; url?: string; data?: unknown },
>(finding: T): T | null {
    const spec = CONSOLE_FINDINGS[finding.code];
    const data = finding.data as Record<string, unknown> | undefined;
    const entries = data?.[spec?.key ?? ""];
    if (!spec || !Array.isArray(entries) || !finding.url) {
        return finding;
    }
    const pageUrl = withoutFragment(finding.url);
    const own = entries.filter((entry) => {
        const location = (entry as { location?: { url?: unknown } } | null)?.location;
        return typeof location?.url === "string" && withoutFragment(location.url) === pageUrl;
    });
    if (own.length === 0) {
        return null;
    }
    return {
        ...finding,
        message: `Detected ${own.length} unique console ${spec.label}(s) on this page.`,
        data: { ...data, [spec.key]: own },
    };
}

/** Report enriched with the errors and warnings found for the resource; `data` is JSON-encoded. */
export function buildExportedReport(
    ctx: Pick<ResourceContext, "report" | "findings">,
): ExportedReport {
    const collect = (type: "error" | "warning"): ReportFinding[] =>
        ctx.findings
            .filter((finding) => finding.type === type)
            .map(restrictToOwnLocation)
            .filter((finding): finding is Finding => finding !== null)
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
