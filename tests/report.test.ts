import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildExportedReport } from "../src/engine/report.js";
import type { Finding, ResourceContext } from "../src/engine/types.js";

describe("buildExportedReport", () => {
    it("keeps only console messages located on the finding's own URL", () => {
        const url = "https://example.com/page#frag";
        const base = { plugin: "console", category: "technical", message: "m" };
        const ctx = {
            report: { url },
            findings: [
                {
                    ...base,
                    url,
                    type: "error",
                    code: "CONSOLE_ERRORS_DETECTED",
                    data: {
                        errors: [
                            { text: "a", location: { url: "https://example.com/page" } },
                            { text: "b", location: { url: "https://example.com/other" } },
                            { text: "c" },
                        ],
                    },
                },
                {
                    ...base,
                    url,
                    type: "warning",
                    code: "CONSOLE_WARNINGS_DETECTED",
                    data: { warnings: [{ text: "d", location: { url: "https://x.test/" } }] },
                },
                { ...base, url, type: "error", code: "E1" },
            ] as Finding[],
        } as unknown as ResourceContext;

        const exported = buildExportedReport(ctx);

        assert.deepEqual(
            exported.errors.map((f) => f.code),
            ["CONSOLE_ERRORS_DETECTED", "E1"],
        );
        assert.deepEqual(JSON.parse(exported.errors[0].data).errors, [
            { text: "a", location: { url: "https://example.com/page" } },
        ]);
        assert.equal(exported.warnings.length, 0);
    });
});
