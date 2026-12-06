import assert from "node:assert/strict";
import test from "node:test";

import { buildEmailContent, parseEmailConfig } from "../src/utils/EmailNotifier.js";

test("parseEmailConfig requires host and recipients", () => {
    assert.equal(parseEmailConfig({ SMTP_HOST: "smtp.test" }), null);
    assert.equal(parseEmailConfig({ EMAIL_RECIPIENTS: "a@test.com" }), null);
});

test("parseEmailConfig parses recipients and defaults", () => {
    const config = parseEmailConfig({
        SMTP_HOST: "smtp.test",
        EMAIL_RECIPIENTS: "a@test.com, b@test.com;c@test.com",
        SMTP_USER: "me@test.com",
    });
    assert.deepEqual(config?.recipients, ["a@test.com", "b@test.com", "c@test.com"]);
    assert.equal(config?.port, 587);
    assert.equal(config?.from, "me@test.com");
});

test("parseEmailConfig uses 465 when secure", () => {
    const config = parseEmailConfig({
        SMTP_HOST: "h",
        EMAIL_RECIPIENTS: "a@test.com",
        SMTP_SECURE: "true",
    });
    assert.equal(config?.port, 465);
});

test("buildEmailContent mentions origin and counts", () => {
    const { subject, text, html } = buildEmailContent({
        origin: "https://example.com",
        startedAt: new Date("2026-01-01T00:00:00Z"),
        endedAt: new Date("2026-01-01T00:01:00Z"),
        durationLabel: "1m",
        findings: 3,
        warnings: 2,
        errors: 1,
        urlsSeen: 10,
        plugins: [{ plugin: "seo<x>", treatedUrls: 4, infos: 1, warnings: 2, errors: 3 }],
    });
    assert.match(subject, /example\.com/);
    assert.match(text, /Findings: 3/);
    assert.match(text, /do not archive it/);
    assert.match(html, /do not archive it/);
    assert.match(text, /\| seo<x> +\| 4 +\| 1 +\| 2 +\| 3 +\|/);
    assert.match(html, /<td[^>]*>seo&lt;x&gt;<\/td>/);
});
