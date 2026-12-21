// Run with Node.js. Supply an earlier retrieval module to compare two implementations.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { buildIndex, chunkDocument, makeDocument } from "../retrieval.mjs";

const docs = Array.from({ length: 12 }, (_, i) => makeDocument(i, "Source " + i,
  Array.from({ length: 7000 }, (_, j) =>
    j % 97 === 0 ? "rare" + i + "x" + j : "item" + (j % 300)).join(" ")));
const implementations = [];
if (process.argv[2]) {
  const baseline = await import(pathToFileURL(process.argv[2]).href);
  implementations.push(["baseline", baseline.buildIndex]);
}
implementations.push(["current", buildIndex]);
console.log(process.version, docs.flatMap(chunkDocument).length, "passages");
const searches = implementations.map(([name, build]) => {
  const start = performance.now();
  const search = build(docs);
  console.log(name, "single index build (ms)", (performance.now() - start).toFixed(2));
  return [name, search];
});

for (const kind of ["rare", "frequent"]) {
  const queries = Array.from({ length: 1000 }, (_, i) => kind === "rare"
    ? "rare" + (i % 12) + "x" + (97 * (i % 70)) : "item" + (i % 300));
  for (const query of queries) {
    const expected = searches[0][1](query);
    assert.ok(expected.length);
    if (searches.length > 1) assert.deepEqual(searches[1][1](query), expected);
  }
  for (const [name, search] of searches) {
    const times = [];
    for (let run = 0; run < 9; run++) {
      const start = performance.now();
      for (const query of queries) search(query);
      times.push(performance.now() - start);
    }
    console.log(name, kind, "median ms per 1,000 queries", times.sort((a, b) => a - b)[4].toFixed(2));
  }
}
