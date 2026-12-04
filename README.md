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

## Verify

```sh
node --test tests/retrieval.test.mjs
CHROMIUM_PATH=/usr/bin/chromium node --test tests/browser.cjs
```

Run the browser test with the static server running and Playwright available. It covers sample retrieval, source inspection, local Markdown ingestion, an unmatched query, tab-local state and responsive layout.

MIT. See [LICENSE](LICENSE).
