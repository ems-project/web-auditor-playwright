import path from "node:path";
import nodemailer from "nodemailer";

import type { PluginSummary } from "../engine/types.js";

export type EmailConfig = {
    host: string;
    port: number;
    secure: boolean;
    user?: string;
    password?: string;
    from: string;
    recipients: string[];
};

export type EmailSummary = {
    origin: string;
    startedAt: Date;
    endedAt: Date;
    durationLabel: string;
    findings: number;
    warnings: number;
    errors: number;
    urlsSeen: number;
    plugins: PluginSummary[];
};

export function parseEmailConfig(env: NodeJS.ProcessEnv): EmailConfig | null {
    const host = env.SMTP_HOST?.trim();
    const recipients = (env.EMAIL_RECIPIENTS ?? "")
        .split(/[,;\s]+/)
        .map((value) => value.trim())
        .filter(Boolean);
    if (!host || recipients.length === 0) {
        return null;
    }
    const secure = (env.SMTP_SECURE ?? "false") === "true";
    const port = Number(env.SMTP_PORT);
    const user = env.SMTP_USER?.trim() || undefined;
    return {
        host,
        port: Number.isInteger(port) && port > 0 ? port : secure ? 465 : 587,
        secure,
        user,
        password: env.SMTP_PASSWORD || undefined,
        from: env.EMAIL_FROM?.trim() || user || "web-auditor@localhost",
        recipients,
    };
}

const DELETE_NOTICE =
    "Please delete this email once you have read it and do not archive it: storing it needlessly has an environmental cost.";

const PLUGIN_TABLE_HEADERS = ["Plugin", "Treated", "Info", "Warnings", "Errors"];

function pluginRows(plugins: PluginSummary[]): (string | number)[][] {
    return plugins.map((p) => [p.plugin, p.treatedUrls, p.infos, p.warnings, p.errors]);
}

function escapeHtml(value: string | number): string {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

export function buildPluginTableText(plugins: PluginSummary[]): string {
    const rows = pluginRows(plugins);
    const widths = PLUGIN_TABLE_HEADERS.map((header, i) =>
        Math.max(header.length, ...rows.map((row) => String(row[i]).length)),
    );
    const line = (row: (string | number)[]) =>
        "| " + row.map((cell, i) => String(cell).padEnd(widths[i])).join(" | ") + " |";
    const separator = "+-" + widths.map((w) => "-".repeat(w)).join("-+-") + "-+";
    return [separator, line(PLUGIN_TABLE_HEADERS), separator, ...rows.map(line), separator].join(
        "\n",
    );
}

export function buildPluginTableHtml(plugins: PluginSummary[]): string {
    const cell = (tag: string, value: string | number, index: number) =>
        `<${tag} style="border:1px solid #ccc;padding:4px 8px;text-align:${index === 0 ? "left" : "right"}">${escapeHtml(value)}</${tag}>`;
    const row = (tag: string, values: (string | number)[]) =>
        `<tr>${values.map((value, i) => cell(tag, value, i)).join("")}</tr>`;
    return `<table style="border-collapse:collapse">${row("th", PLUGIN_TABLE_HEADERS)}${pluginRows(
        plugins,
    )
        .map((values) => row("td", values))
        .join("")}</table>`;
}

export function buildEmailContent(summary: EmailSummary): {
    subject: string;
    text: string;
    html: string;
} {
    const stats: [string, string | number][] = [
        ["Started", summary.startedAt.toISOString()],
        ["Ended", summary.endedAt.toISOString()],
        ["Duration", summary.durationLabel],
        ["URLs seen", summary.urlsSeen],
        ["Findings", summary.findings],
        ["Warnings", summary.warnings],
        ["Errors", summary.errors],
    ];
    const html = [
        `<p>Audit of <a href="${escapeHtml(summary.origin)}">${escapeHtml(summary.origin)}</a> completed.</p>`,
        `<ul>${stats.map(([k, v]) => `<li>${k}: ${escapeHtml(v)}</li>`).join("")}</ul>`,
        "<h3>Plugin summary</h3>",
        summary.plugins.length > 0
            ? buildPluginTableHtml(summary.plugins)
            : "<p>No plugin summaries.</p>",
        "<p>Generated files are attached.</p>",
        `<p><em>${escapeHtml(DELETE_NOTICE)}</em></p>`,
    ].join("\n");
    return {
        html,
        subject: `Web Auditor: audit summary for ${summary.origin}`,
        text: [
            `Audit of ${summary.origin} completed.`,
            "",
            `Started: ${summary.startedAt.toISOString()}`,
            `Ended: ${summary.endedAt.toISOString()}`,
            `Duration: ${summary.durationLabel}`,
            `URLs seen: ${summary.urlsSeen}`,
            `Findings: ${summary.findings}`,
            `Warnings: ${summary.warnings}`,
            `Errors: ${summary.errors}`,
            "",
            "Plugin summary",
            summary.plugins.length > 0
                ? buildPluginTableText(summary.plugins)
                : "No plugin summaries.",
            "",
            "Generated files are attached.",
            "",
            DELETE_NOTICE,
        ].join("\n"),
    };
}

export async function sendAuditEmail(
    config: EmailConfig,
    summary: EmailSummary,
    attachmentPaths: string[],
): Promise<void> {
    const transport = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: config.user ? { user: config.user, pass: config.password ?? "" } : undefined,
        connectionTimeout: 15000,
        socketTimeout: 60000,
    });
    const { subject, text, html } = buildEmailContent(summary);
    await transport.sendMail({
        from: config.from,
        to: config.recipients,
        subject,
        text,
        html,
        attachments: attachmentPaths.map((filePath) => ({
            filename: path.basename(filePath),
            path: filePath,
        })),
    });
}
