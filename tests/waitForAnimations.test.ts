import assert from "node:assert/strict";
import test from "node:test";
import type { Page } from "playwright";
import { waitForAnimations } from "../src/engine/utils.js";

test("waitForAnimations forwards timeout and idle time to the page", async () => {
    let received: unknown;
    const page = {
        evaluate: async (_fn: unknown, arg: unknown) => {
            received = arg;
            return { stable: false, maxRunningAnimations: 2 };
        },
    } as unknown as Page;

    assert.deepEqual(await waitForAnimations(page, 1234, 56), {
        stable: false,
        maxRunningAnimations: 2,
    });
    assert.deepEqual(received, { timeout: 1234, idleTime: 56 });
});
