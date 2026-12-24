# ContextIQ · Local document Q&A with Qwen and BM25

ContextIQ retrieves passages from plain text and Markdown, then optionally uses **Qwen 2.5 3B via Ollama** to answer questions. Each generated answer includes a quotation and a link to inspect its source passage. Search runs independently in the browser.

## Try local retrieval-augmented generation (RAG)

Install [Ollama](https://ollama.com/download) and start the app or run `ollama serve`. In a separate terminal in this repository, run

```sh
ollama pull qwen2.5:3b
python3 -m http.server 3006 --bind 127.0.0.1
```

Open [ContextIQ](http://127.0.0.1:3006/), select **How long is database backup retention?**, then click **Generate local answer**. Look for thirty days and use **View evidence** to check the database backup procedure. To use search alone, skip Ollama and just start the Python server.

### How answers are checked

1. The browser ranks passages using BM25. Only pages served on localhost or 127.0.0.1 offer generation, and only after a successful search.
2. On request, [the client](answers.mjs) sends the question and up to three matching excerpts to Ollama at `127.0.0.1:11434/api/chat`. A short document can fit in one excerpt. No API key, external provider or chat history is used.
3. A JSON schema requests one answer, a source number and a supporting quotation. Source zero signals insufficient evidence. The client rejects unknown source numbers and quotes missing from the cited passage. This checks attribution only. A model can still misinterpret evidence or follow malicious text in a document.
4. Search results remain available if the model is offline, times out after 90 seconds or produces invalid output. Passages over 4,000 characters prevent generation for that search.

The workspace starts with three synthetic documents. Added documents clear on reload.

## Retrieval

Documents are split into passages of up to 75 whitespace-delimited words with a 12-word overlap. Indexing tokenizes passages with Unicode normalization. A BM25 scorer ranks passages by query term frequency, corpus frequency and passage length. Search returns the original excerpts before any generation. Searches are independent turns and do not infer context from previous questions.

The workspace accepts up to 12 documents with 60,000 characters per document. Its tests use six predefined sample questions with expected first-ranked documents and exact supporting phrases. This is a small regression set. It does not estimate general retrieval quality on unseen documents. Lexical retrieval can miss paraphrases and does not resolve conflicting passages. PDF extraction, embeddings, and vector retrieval are future work.

## How search scales

Each indexed term points to the passages containing it and their precomputed BM25 weights. Search visits only the lists for distinct query terms and keeps the best three matches, breaking ties by document ID and passage number. Uploading a document rebuilds the index because corpus statistics change. Common terms can still touch every passage.

Run `node tests/benchmark.mjs` to measure index construction and two synthetic query workloads. To compare with the previous full scan from a Git checkout, run:

```sh
baseline=$(mktemp -d)
git show ae6a411785b385bf67cf6425c3efb6758a8e345c:retrieval.mjs > "$baseline/retrieval.mjs"
node tests/benchmark.mjs "$baseline/retrieval.mjs"
```

The comparison checks exact result equality before timing nine batches of 1,000 queries each. The median measures warm in-process retrieval on generated text, excluding file reading, indexing and rendering. Timings depend on hardware and runtime.

## Verify

```sh
node --test tests/*.test.mjs
# Optional live model check with Ollama running
LIVE_OLLAMA=1 node --test tests/answers.test.mjs
CHROMIUM_PATH=/usr/bin/chromium node --test tests/browser.cjs
```

Default generation tests use simulated responses. The live check requires Node.js 20+ and the model above. Run the browser test with the static server running and Playwright available. It covers sample retrieval, source inspection, local Markdown ingestion, an unmatched query, tab-local state and responsive layout.

MIT. See [LICENSE](LICENSE).
