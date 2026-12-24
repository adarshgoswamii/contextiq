import { test } from "node:test";
import assert from "node:assert/strict";
import { generateAnswer } from "../answers.mjs";
import { samples } from "../samples.mjs";
import { buildIndex } from "../retrieval.mjs";

const question = "How long is database backup retention?";
const hits = buildIndex(samples)(question);
const answer = "Thirty days.";
const quote = "Database backup retention is thirty days.";
const mock = value => async () => Response.json({
  done: true, message: { content: JSON.stringify(value) },
});

test("only send the question and ranked text to local Ollama", async () => {
  const result = await generateAnswer(question, hits, (url, options) => {
    assert.equal(url, "http://127.0.0.1:11434/api/chat");
    const body = JSON.parse(options.body);
    assert.equal(body.stream, false);
    assert.deepEqual(JSON.parse(body.messages[1].content), {
      question, passages: hits.map(({ text }, i) => ({ source: i + 1, text })),
    });
    return mock({ answer, source: 1, quote })();
  });
  assert.deepEqual(result, { answer, index: 0, quote });
});

test("skip empty retrieval and reject unsupported answers", async () => {
  assert.equal(await generateAnswer(question, [], assert.fail), null);
  for (const output of [
    { answer, source: 0, quote }, { answer, source: 99, quote },
    { answer, source: 1, quote: "Invented evidence" }, { answer, source: 1, quote: "" },
  ]) assert.equal(await generateAnswer(question, hits, mock(output)), null);
});

test("unavailable or malformed responses fail safely", async () => {
  await assert.rejects(generateAnswer(question, hits, async () => new Response("", { status: 404 })));
  await assert.rejects(generateAnswer(question, hits, async () => Response.json({ done: true, message: { content: "invalid" } })));
});

test("live Ollama sample", { skip: !process.env.LIVE_OLLAMA }, async () => {
  const result = await generateAnswer(question, hits);
  assert.equal(result?.index, 0);
  assert.match(result.answer, /thirty|30/i);
  assert.match(result.quote, /thirty days/i);
});
