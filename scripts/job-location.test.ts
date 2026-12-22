import assert from "node:assert/strict";
import { extractJobLocation, normalizeJobLocation, resolveJobLocation } from "../features/resume-match/location.ts";

assert.equal(normalizeJobLocation("San Mateo, CA United States"), "San Mateo, CA");
assert.equal(normalizeJobLocation("San Mateo, California, USA"), "San Mateo, CA");
assert.equal(normalizeJobLocation("San Francisco, California; San Jose, CA"), "San Francisco, CA; San Jose, CA");
assert.equal(normalizeJobLocation("Remote - United States"), "Remote");
assert.equal(extractJobLocation("MBA Full-Time Hire - Product\nSan Mateo, CA United States\nWho We Are"), "San Mateo, CA");
assert.equal(extractJobLocation("Who We Are\nAll roles are based onsite 5 days per week at our HQ in San Mateo, CA."), "San Mateo, CA");
assert.equal(extractJobLocation("Our customers are across the United States."), "");
assert.equal(resolveJobLocation("United States", "MBA Full-Time Hire - Product\nSan Mateo, CA United States"), "San Mateo, CA");
assert.equal(resolveJobLocation("San Mateo, California", "Our HQ is in Austin, TX."), "San Mateo, CA");

console.log("job location tests passed");
