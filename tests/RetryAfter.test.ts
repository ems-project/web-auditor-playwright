import test from "node:test";
import assert from "node:assert/strict";
import { parseRetryAfterMs } from "../src/engine/utils.js";

test("parseRetryAfterMs handles seconds, dates and invalid values", () => {
    assert.equal(parseRetryAfterMs("5"), 5000);
    assert.equal(parseRetryAfterMs(undefined), undefined);
    assert.equal(parseRetryAfterMs("garbage"), undefined);
    const now = Date.parse("2026-01-01T00:00:00Z");
    assert.equal(parseRetryAfterMs("Thu, 01 Jan 2026 00:00:10 GMT", now), 10000);
});
