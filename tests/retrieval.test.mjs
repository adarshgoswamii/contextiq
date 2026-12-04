import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIndex, chunkDocument, makeDocument, tokenize } from "../retrieval.mjs";
import { samples } from "../samples.mjs";

test("known-answer fixture questions retrieve the expected source first", () => {
  const search = buildIndex(samples);
  for (const [query, id, phrase] of [
    ["How long is database backup retention?", 2, "retention is thirty days"],
    ["When are customer-facing outages communicated?", 1, "every thirty minutes"],
    ["Who approves a new supplier?", 3, "A second buyer approves"],
    ["When is PostgreSQL backed up?", 2, "02:00 UTC"],
    ["What goes in the incident review?", 1, "customer impact"],
    ["How are changes to bank details verified?", 3, "previously known contact"],
  ]) {
    const best = search(query)[0];
    assert.equal(best?.id, id, query);
    assert.ok(best.text.includes(phrase), query);
  }
});

test("empty and unmatched queries return no passages", () => {
  const search = buildIndex(samples);
  assert.deepEqual(search("  what is the  "), []);
  assert.deepEqual(search("volcano seismograph"), []);
  assert.deepEqual(buildIndex([])("database"), []);
});

test("long documents preserve exact overlapping text and word references", () => {
  const text = Array.from({ length: 155 }, (_, index) => `word${index + 1}`).join(" ");
  const chunks = chunkDocument(makeDocument(7, "Fixture", text));
  assert.deepEqual(chunks.map(({ from, to }) => [from, to]), [[1, 75], [64, 138], [127, 155]]);
  assert.ok(chunks[1].text.startsWith("word64 "));
  assert.ok(chunks[1].text.endsWith("word138"));
  assert.ok(text.includes(chunks[2].text));
  assert.equal(buildIndex([makeDocument(7, "Fixture", text)])("word155")[0].index, 3);
});

test("indexes user-added Unicode text and rejects invalid input", () => {
  const document = makeDocument(4, "  Guía interna  ", "La revisión se completa en Bogotá.");
  assert.equal(document.title, "Guía interna");
  assert.deepEqual(tokenize("BOGOTA\u0301"), ["bogotá"]);
  const result = buildIndex([...samples, document])("BOGOTÁ");
  assert.equal(result[0].id, 4);
  for (const text of ["", "the has", "bad\u0000data", "a".repeat(60001)]) {
    assert.throws(() => makeDocument(5, "Invalid", text), /readable/);
  }
});
