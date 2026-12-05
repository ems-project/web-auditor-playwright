import assert from "node:assert/strict";
import { it } from "node:test";

import { TimeUtils } from "../src/utils/TimeUtils.js";

it("toLocalIso formats ISO 8601 with offset and no milliseconds", () => {
    const value = TimeUtils.toLocalIso(new Date(2026, 11, 5, 21, 16, 33, 908));
    assert.match(value, /^2026-12-05T21:16:33[+-]\d{2}:\d{2}$/);
    assert.equal(new Date(value).getTime(), new Date(2026, 11, 5, 21, 16, 33).getTime());
});
