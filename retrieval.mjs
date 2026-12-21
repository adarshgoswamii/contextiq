const stopWords = new Set("a an and are as at be by can do does for from had has have how i in is it me my of on or should so that the their this to was what when where which who will with you your".split(" "));
const chunkSize = 75;
const overlap = 12;

export function tokenize(text) {
  return (text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? [])
    .filter(term => !stopWords.has(term));
}

export function makeDocument(id, title, content) {
  if (typeof title !== "string" || !title.trim() || title.trim().length > 100) {
    throw new Error("Enter a document title up to 100 characters.");
  }
  if (typeof content !== "string" || /\u0000/.test(content) || content.length > 60000 || !tokenize(content).length) {
    throw new Error("Enter readable document text up to 60,000 characters.");
  }
  return { id, title: title.trim(), content };
}

export function chunkDocument(document) {
  const words = [...document.content.matchAll(/\S+/gu)];
  const chunks = [];
  for (let start = 0; start < words.length; start += chunkSize - overlap) {
    const last = Math.min(start + chunkSize, words.length) - 1;
    const end = words[last].index + words[last][0].length;
    const text = document.content.slice(words[start].index, end);
    chunks.push({
      id: document.id,
      title: document.title,
      index: chunks.length + 1,
      from: start + 1,
      to: last + 1,
      text,
    });
    if (last === words.length - 1) break;
  }
  return chunks;
}

function compareHits(a, b) {
  return b.score - a.score || a.id - b.id || a.index - b.index;
}

export function buildIndex(documents) {
  const chunks = documents.flatMap(chunkDocument);
  const postings = new Map();
  let totalLength = 0;
  for (const chunk of chunks) {
    const terms = tokenize(chunk.text);
    totalLength += terms.length;
    const counts = new Map();
    for (const term of terms) counts.set(term, (counts.get(term) ?? 0) + 1);
    for (const [term, frequency] of counts) {
      if (!postings.has(term)) postings.set(term, []);
      postings.get(term).push({ chunk, frequency, length: terms.length, weight: 0 });
    }
  }

  // The corpus is fixed until the next upload, so compute BM25 contributions once.
  const average = totalLength / Math.max(chunks.length, 1) || 1;
  for (const list of postings.values()) {
    const idf = Math.log(1 + (chunks.length - list.length + 0.5) / (list.length + 0.5));
    for (const posting of list) {
      const { frequency, length } = posting;
      const normalization = 1.2 * (0.25 + 0.75 * length / average);
      posting.weight = idf * frequency * 2.2 / (frequency + normalization);
    }
  }

  return query => {
    const scores = new Map();
    for (const term of new Set(tokenize(query))) {
      for (const { chunk, weight } of postings.get(term) ?? []) {
        scores.set(chunk, (scores.get(chunk) ?? 0) + weight);
      }
    }
    const best = [];
    for (const [chunk, score] of scores) {
      const hit = { ...chunk, score };
      if (best.length === 3 && compareHits(hit, best[2]) >= 0) continue;
      best.push(hit);
      best.sort(compareHits);
      if (best.length > 3) best.pop();
    }
    return best;
  };
}
