import test from "node:test";
import assert from "node:assert/strict";
import { haversineKm, parseCoordinate } from "./geo.js";

test("haversine distance is zero for the same point", () => {
  assert.equal(haversineKm(-2.0563186, 106.0934117, -2.0563186, 106.0934117), 0);
});

test("haversine distance returns a plausible local distance", () => {
  const distance = haversineKm(-2.0563186, 106.0934117, -2.1084697, 106.0721027);
  assert.ok(distance > 5 && distance < 7);
});

test("coordinate parsing rejects out-of-range and non-numeric values", () => {
  assert.equal(parseCoordinate("-2.05", -90, 90), -2.05);
  assert.equal(parseCoordinate("91", -90, 90), null);
  assert.equal(parseCoordinate("north", -90, 90), null);
});
