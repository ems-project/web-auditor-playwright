import path from "node:path";
import nodemailer from "nodemailer";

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

export function buildEmailContent(summary: EmailSummary): { subject: string; text: string } {
    return {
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
            "Generated files are attached.",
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
    const { subject, text } = buildEmailContent(summary);
    await transport.sendMail({
        from: config.from,
        to: config.recipients,
        subject,
        text,
        attachments: attachmentPaths.map((filePath) => ({
            filename: path.basename(filePath),
            path: filePath,
        })),
    });
}
