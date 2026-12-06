import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { describe, it } from "node:test";

import type { Finding, ResourceContext } from "../src/engine/types.js";
import { ConsolePlugin } from "../src/plugins/ConsolePlugin.js";

function message(text: string) {
    return { type: () => "error", text: () => text, location: () => ({}) };
}

async function audit(
    plugin: ConsolePlugin,
    engineState: ResourceContext["engineState"],
    url: string,
    mime: string,
    text: string,
): Promise<Finding[]> {
    const ctx = {
        url,
        depth: 0,
        mime,
        page: new EventEmitter(),
        findings: [] as Finding[],
        auditors: [] as string[],
        engineState,
        report: { url, is_web: mime === "text/html" },
    } as unknown as ResourceContext;

    await plugin.run("beforeGoto", ctx);
    ctx.page.emit("console", message(text));
    await plugin.run("beforeFinally", ctx);
    return ctx.findings;
}

describe("ConsolePlugin", () => {
    it("ignores console messages emitted while loading non-HTML resources", async () => {
        const plugin = new ConsolePlugin({ auditOnlyStartUrl: false, ignoredTextPatterns: [] });
        const engineState = { any: {} } as ResourceContext["engineState"];

        const image = await audit(
            plugin,
            engineState,
            "https://x.test/a.svg",
            "image/svg+xml",
            "csp",
        );
        const html = await audit(plugin, engineState, "https://x.test/", "text/html", "html-error");

        assert.equal(image.length, 0);
        const errors = (html[0].data as { errors: Array<{ text: string }> }).errors;
        assert.deepEqual(
            errors.map((e) => e.text),
            ["html-error"],
        );
    });
});
