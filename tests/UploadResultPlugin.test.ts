import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Finding, ResourceContext } from "../src/engine/types.js";
import { UploadResultPlugin } from "../src/plugins/UploadResultPlugin.js";

type Call = { url: string; init: RequestInit };

function buildContext(url = "https://example.com/page"): ResourceContext {
    return {
        url,
        findings: [
            {
                plugin: "p",
                category: "html",
                type: "error",
                code: "E1",
                message: "bad",
                url,
                data: { a: 1 },
            },
            { plugin: "p", category: "seo", type: "warning", code: "W1", message: "meh", url },
            { plugin: "p", category: "seo", type: "info", code: "I1", message: "ok", url },
        ] as Finding[],
        auditors: [] as string[],
        engineState: { any: {} },
        report: { url },
    } as unknown as ResourceContext;
}

function buildPlugin(statuses: Array<number | Error>, retries = 1) {
    const calls: Call[] = [];
    const plugin = new UploadResultPlugin({
        endpoint: "https://admin.test/api/data/audit/index/%uid%",
        headers: { Authorization: "Bearer token" },
        retries,
        retryDelayMs: 0,
        fetchImpl: async (url, init) => {
            calls.push({ url, init });
            const next = statuses[Math.min(calls.length - 1, statuses.length - 1)];
            if (next instanceof Error) throw next;
            return { ok: next >= 200 && next < 300, status: next };
        },
    });
    return { plugin, calls };
}

describe("UploadResultPlugin", () => {
    it("requires the %uid% placeholder", () => {
        assert.throws(() => new UploadResultPlugin({ endpoint: "https://admin.test/index" }));
    });

    it("builds a stable endpoint from the url and posts the report with headers", async () => {
        const { plugin, calls } = buildPlugin([200]);
        const ctx = buildContext();

        await plugin.run("finally", ctx);
        await plugin.run("finally", ctx);

        const uid = UploadResultPlugin.buildUid("https://example.com/page");
        assert.equal(calls[0].url, `https://admin.test/api/data/audit/index/${uid}`);
        assert.equal(calls[0].url, calls[1].url);
        assert.equal(calls[0].init.method, "POST");
        assert.deepEqual(calls[0].init.headers, {
            "Content-Type": "application/json",
            Authorization: "Bearer token",
        });
        assert.deepEqual(JSON.parse(calls[0].init.body as string), {
            url: "https://example.com/page",
            errors: [
                {
                    type: "error",
                    category: "html",
                    code: "E1",
                    message: "bad",
                    data: '{"a":1}',
                },
            ],
            warnings: [{ type: "warning", category: "seo", code: "W1", message: "meh", data: "" }],
        });
        assert.equal(ctx.findings.length, 3);
    });

    it("retries on server errors then succeeds", async () => {
        const { plugin, calls } = buildPlugin([503, 200]);
        const ctx = buildContext();

        await plugin.run("finally", ctx);

        assert.equal(calls.length, 2);
        assert.equal(ctx.findings.length, 3);
    });

    it("emits a warning once retries are exhausted", async () => {
        const { plugin, calls } = buildPlugin([new Error("boom")], 2);
        const ctx = buildContext();

        await plugin.run("finally", ctx);

        assert.equal(calls.length, 3);
        assert.equal(ctx.findings.length, 4);
        assert.equal(ctx.findings[3].code, "UPLOAD_RESULT_FAILED");
        assert.equal(ctx.findings[3].type, "warning");
    });

    it("does not retry on non-retryable client errors", async () => {
        const { plugin, calls } = buildPlugin([401], 3);
        const ctx = buildContext();

        await plugin.run("finally", ctx);

        assert.equal(calls.length, 1);
        assert.equal(ctx.findings[3].code, "UPLOAD_RESULT_FAILED");
    });
});
