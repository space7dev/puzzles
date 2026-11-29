import { test } from "node:test";
import assert from "node:assert/strict";
import { createRng, newId, randomSeed, shuffled } from "./rng";
import { parseRoute } from "../games/registry";

test("seeded RNG is deterministic and in range", () => {
  const a = createRng(123);
  const b = createRng(123);
  const values = Array.from({ length: 1000 }, () => a());
  assert.deepEqual(values, Array.from({ length: 1000 }, () => b()));
  assert.ok(values.every((v) => v >= 0 && v < 1));
  assert.notEqual(createRng(124)(), createRng(123)());
  const seed = randomSeed();
  assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32);
});

test("ids are unique, with or without crypto.randomUUID", () => {
  const ids = new Set(Array.from({ length: 200 }, newId));
  assert.equal(ids.size, 200);
  const original = Object.getOwnPropertyDescriptor(globalThis.crypto, "randomUUID");
  Object.defineProperty(globalThis.crypto, "randomUUID", { value: undefined, configurable: true });
  try {
    const id = newId();
    assert.match(id, /^[0-9a-f]{32}$/);
    assert.notEqual(id, newId());
  } finally {
    if (original) Object.defineProperty(globalThis.crypto, "randomUUID", original);
    else delete (globalThis.crypto as { randomUUID?: unknown }).randomUUID;
  }
});

test("shuffle keeps every item", () => {
  const items = Array.from({ length: 50 }, (_, i) => i);
  const result = shuffled(items, createRng(9));
  assert.deepEqual([...result].sort((x, y) => x - y), items);
  assert.notDeepEqual(result, items);
});

test("routes come from the URL hash", () => {
  assert.deepEqual(parseRoute(""), { page: "home" });
  assert.deepEqual(parseRoute("#/"), { page: "home" });
  assert.deepEqual(parseRoute("#/sudoku"), { page: "game", id: "sudoku", daily: false });
  assert.deepEqual(parseRoute("#/pipes/daily"), { page: "game", id: "pipes", daily: true });
  assert.deepEqual(parseRoute("#/stats"), { page: "stats" });
  assert.deepEqual(parseRoute("#/pipes/weekly"), { page: "home" });
  assert.deepEqual(parseRoute("#/stats/daily"), { page: "home" });
  assert.deepEqual(parseRoute("#slide"), { page: "game", id: "slide", daily: false });
  assert.deepEqual(parseRoute("#/nope"), { page: "home" });
});
