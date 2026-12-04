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

export function buildIndex(documents) {
  const frequencies = new Map();
  let totalLength = 0;
  const entries = documents.flatMap(chunkDocument).map(chunk => {
    const terms = tokenize(chunk.text);
    const counts = new Map();
    for (const term of terms) counts.set(term, (counts.get(term) ?? 0) + 1);
    for (const term of counts.keys()) frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
    totalLength += terms.length;
    return { chunk, counts, length: terms.length };
  });
  const average = totalLength / Math.max(entries.length, 1) || 1;

  return query => {
    const terms = new Set(tokenize(query));
    const ranked = [];
    for (const { chunk, counts, length } of entries) {
      let score = 0;
      for (const term of terms) {
        const frequency = counts.get(term);
        if (!frequency) continue;
        const documentFrequency = frequencies.get(term);
        const idf = Math.log(1 + (entries.length - documentFrequency + 0.5) / (documentFrequency + 0.5));
        const normalization = 1.2 * (0.25 + 0.75 * length / average);
        score += idf * frequency * 2.2 / (frequency + normalization);
      }
      if (score > 0) ranked.push({ ...chunk, score });
    }
    return ranked.sort((left, right) => right.score - left.score || left.id - right.id || left.index - right.index)
      .slice(0, 3);
  };
}
