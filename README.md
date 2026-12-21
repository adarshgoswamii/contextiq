# ContextIQ · Offline document retrieval

ContextIQ searches plain text and Markdown and returns ranked source passages with document titles and word ranges. Use the sample questions or paste or add a local document to see it indexed. Source buttons open the underlying indexed text.

## Run

From the repository root:

```sh
python3 -m http.server 3006 --bind 127.0.0.1
```

Open `http://127.0.0.1:3006/`. No account, model download or API key is required. The demo starts with three synthetic documents. Added documents stay in the browser tab and clear on reload.

Search is the first control group on desktop and mobile. For a quick check, ask “How long is database backup retention?” and open the source beneath the leading passage.

## Retrieval

Documents are split into passages of up to 75 whitespace-delimited words with a 12-word overlap. Indexing tokenizes passages with Unicode normalization. A BM25 scorer ranks passages by query term frequency, corpus frequency and passage length. The result is an extract from the source, with no generated text. Searches are independent turns and do not infer context from previous questions.

The workspace accepts up to 12 documents with 60,000 characters per document. Its tests use six predefined sample questions with expected first-ranked documents and exact supporting phrases. This is a small regression set. It does not estimate general retrieval quality on unseen documents. Lexical retrieval can miss paraphrases and does not resolve conflicting passages. PDF extraction, embeddings, vector retrieval and generation are future work.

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
node --test tests/retrieval.test.mjs
CHROMIUM_PATH=/usr/bin/chromium node --test tests/browser.cjs
```

Run the browser test with the static server running and Playwright available. It covers sample retrieval, source inspection, local Markdown ingestion, an unmatched query, tab-local state and responsive layout.

MIT. See [LICENSE](LICENSE).
