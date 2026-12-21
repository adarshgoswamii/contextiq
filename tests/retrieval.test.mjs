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


// Independent full scan to catch changes in the index's scores, ordering and source ranges.
function referenceSearch(documents, query) {
  const chunks = documents.flatMap(chunkDocument);
  const tokens = chunks.map(chunk => tokenize(chunk.text));
  const average = tokens.reduce((sum, terms) => sum + terms.length, 0) / chunks.length || 1;
  const scores = chunks.map(chunk => ({ ...chunk, score: 0 }));
  for (const term of new Set(tokenize(query))) {
    const df = tokens.filter(words => words.includes(term)).length;
    const idf = Math.log(1 + (chunks.length - df + 0.5) / (df + 0.5));
    tokens.forEach((words, index) => {
      const tf = words.filter(word => word === term).length;
      scores[index].score += idf * tf * 2.2 / (tf + 1.2 * (0.25 + 0.75 * words.length / average));
    });
  }
  return scores.filter(hit => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.id - b.id || a.index - b.index).slice(0, 3);
}

test("postings match exhaustive scoring across overlap, rare terms and Unicode", () => {
  const words = ["common", "backup", "Bogotá", "परीक्षण", "the", "restore", "database"];
  const docs = Array.from({ length: 8 }, (_, i) => makeDocument(8 - i, "Source " + i,
    Array.from({ length: 160 + i }, (_, j) =>
      j === 72 ? "boundary" + i : words[(j * j + i) % words.length]).join(" ")));
  const search = buildIndex(docs);
  for (const token of [...words, "boundary2", "missing", "BOGOTA\u0301"]) {
    for (const other of words) {
      const query = [token, other, token].join(" ");
      assert.deepEqual(search(query), referenceSearch(docs, query), query);
    }
  }
});

test("ties across more than three matches stay deterministic and results are isolated", () => {
  const docs = [9, 4, 3, 8, 1].map(id => makeDocument(id, "Title", "same term"));
  const search = buildIndex(docs);
  const hits = search("term");
  assert.deepEqual(hits.map(hit => hit.id), [1, 3, 4]);
  hits[0].text = "changed";
  assert.deepEqual(search("term term"), referenceSearch(docs, "term"));
});
