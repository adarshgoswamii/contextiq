import { generateAnswer } from "./answers.mjs";
import { buildIndex, makeDocument, tokenize } from "./retrieval.mjs";
import { samples } from "./samples.mjs";

const $ = id => document.getElementById(id);
const documents = [...samples];
let nextId = documents.length + 1;
let search = buildIndex(documents);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function viewSource(title, text, details) {
  $("source-title").textContent = title;
  $("source-meta").textContent = details;
  $("source-text").textContent = text;
  $("source-dialog").showModal();
}

function viewButton(title, text, details, label) {
  const button = element("button", label, "secondary");
  button.type = "button";
  button.addEventListener("click", () => viewSource(title, text, details));
  return button;
}

function renderSources() {
  $("documents").replaceChildren(...documents.map(document => {
    const item = element("li");
    item.append(viewButton(document.title, document.content, "Full indexed source", document.title));
    return item;
  }));
}

$("document-form").addEventListener("submit", async event => {
  event.preventDefault();
  const submit = $("index");
  submit.disabled = true;
  try {
    if (documents.length >= 12) throw new Error("This workspace supports up to 12 documents.");
    const file = $("file").files[0];
    if (file && (!/\.(txt|md)$/i.test(file.name) || file.size > 240000)) {
      throw new Error("Choose a plain text or Markdown file smaller than 240 KB.");
    }
    if (file && $("content").value.trim()) throw new Error("Choose a file or paste text for this document.");
    $("document-status").textContent = "Indexing document…";
    const text = file ? await file.text() : $("content").value;
    const document = makeDocument(nextId, $("title").value, text);
    documents.push(document);
    nextId++;
    search = buildIndex(documents);
    event.target.reset();
    renderSources();
    $("document-status").textContent = `Indexed ${document.title}.`;
  } catch (error) {
    $("document-status").textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

function runSearch(rawQuery) {
  const query = rawQuery.trim();
  if (!tokenize(query).length) {
    $("result-status").textContent = "Enter a question with a topic or use a specific keyword.";
    return;
  }
  const results = search(query);
  const turn = element("li", null, "turn");
  turn.append(element("h3", query));
  if (results.length && ["localhost", "127.0.0.1"].includes(location.hostname)) {
    turn.append(answerPanel(query, results));
  }
  for (const result of results) {
    const article = element("article");
    const range = `Passage ${result.index} · words ${result.from}–${result.to}`;
    article.append(element("h4", result.title),
      element("p", range, "muted"),
      element("blockquote", result.text),
      viewButton(result.title, documents.find(document => document.id === result.id).content, range, "Inspect source"));
    turn.append(article);
  }
  if (!results.length) {
    turn.append(element("p", "No matching passages. Try specific terms from a source or add a relevant document."));
  }
  const conversation = $("conversation");
  conversation.prepend(turn);
  if (conversation.children.length > 8) conversation.lastElementChild.remove();
  $("result-status").textContent = results.length
    ? `${results.length} matching ${results.length === 1 ? "passage" : "passages"}.`
    : "No matches.";
}

$("search-form").addEventListener("submit", event => {
  event.preventDefault();
  runSearch($("query").value);
});

for (const button of $("suggestions").querySelectorAll("button")) {
  button.addEventListener("click", () => {
    $("query").value = button.textContent;
    runSearch(button.textContent);
  });
}
renderSources();

function answerPanel(query, results) {
  const panel = element("div", null, "answer");
  const action = element("button", "Generate local answer");
  const status = element("p", "Sends this question and the matching excerpts to Ollama on this device.", "muted");
  status.setAttribute("role", "status");
  panel.append(action, status);
  action.onclick = async () => {
    action.disabled = true;
    status.textContent = "Reading passages with Qwen 2.5…";
    try {
      const result = await generateAnswer(query, results);
      if (!result) {
        status.textContent = "No verified quote available. Review the passages below.";
        return;
      }
      const hit = results[result.index];
      action.remove();
      status.textContent = "Qwen 2.5 · Check the answer against the quoted evidence.";
      panel.append(element("p", result.answer), element("blockquote", result.quote),
        viewButton(hit.title, hit.text, `Passage ${hit.index} · words ${hit.from}–${hit.to}`, "View evidence · " + hit.title));
    } catch {
      status.textContent = "No complete answer. Start Ollama with qwen2.5:3b installed and retry, or use the passages below.";
    } finally {
      action.disabled = false;
    }
  };
  return panel;
}
