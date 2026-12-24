const assert = require("node:assert/strict");
const { test } = require("node:test");
const { chromium } = require("playwright");

test("retrieves cited sample and uploaded passages in the browser", async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const url = process.env.CONTEXTIQ_URL || "http://127.0.0.1:3006/";
    assert.equal((await page.goto(url)).status(), 200);
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(":focus").textContent(), "Skip to workspace");
    await page.getByRole("button", { name: "How long is database backup retention?" }).click();
    const turn = page.locator("#conversation > li").first();
    const first = turn.locator("article").first();
    assert.equal(await first.getByRole("heading").textContent(), "Database backup procedure");
    assert.match(await first.locator("blockquote").textContent(), /retention is thirty days/);
    await first.getByRole("button", { name: "Inspect source" }).click();
    await page.getByRole("dialog").getByText("Passage 1", { exact: false }).waitFor();
    assert.equal(await page.getByRole("dialog").getByRole("heading").textContent(), "Database backup procedure");
    await page.keyboard.press("Escape");

    await page.getByText("Add a document", { exact: true }).click();
    await page.getByLabel("Title", { exact: true }).fill("QA text");
    await page.getByLabel("Plain text or Markdown file").setInputFiles({
      name: "sample.md", mimeType: "text/markdown", buffer: Buffer.from("The zirconium register is archived quarterly."),
    });
    await page.getByRole("button", { name: "Index document" }).click();
    await page.getByText("Indexed QA text.").waitFor();
    await page.getByLabel("Question or keywords").fill("zirconium register");
    await page.getByRole("button", { name: "Search sources" }).click();
    assert.equal(await turn.locator("article h4").first().textContent(), "QA text");
    await page.getByLabel("Question or keywords").fill("volcano");
    await page.getByRole("button", { name: "Search sources" }).click();
    await turn.getByText("No matching passages.", { exact: false }).waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    const search = await page.getByRole("heading", { name: "Ask or search" }).boundingBox();
    const sources = await page.getByRole("heading", { name: "Sources" }).boundingBox();
    assert.ok(search.y < sources.y);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.setViewportSize({ width: 320, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.reload();
    assert.equal(await page.getByRole("button", { name: "QA text" }).count(), 0);
  } finally {
    await browser.close();
  }
});

test("local answers are opt-in and link back to evidence", async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
    page.setDefaultTimeout(5000);
    let calls = 0;
    await page.route("http://127.0.0.1:11434/api/chat", route => {
      calls++;
      if (calls === 1) return route.abort();
      return route.fulfill({ json: { done: true, message: { content: JSON.stringify({
        source: 1, answer: "Thirty days.", quote: "Database backup retention is thirty days.",
      }) } } });
    });
    await page.goto(process.env.CONTEXTIQ_URL || "http://127.0.0.1:3006/");
    await page.locator("#suggestions button").first().click();
    const button = page.getByRole("button", { name: "Generate local answer" });
    await button.waitFor();
    assert.equal(calls, 0);
    await button.click();
    await page.getByText(/No complete answer/).waitFor();
    await button.click();
    await page.getByText("Thirty days.", { exact: true }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole("button", { name: /View evidence/ }).click();
    assert.match(await page.locator("dialog blockquote").textContent(), /retention is thirty days/);
  } finally {
    await browser.close();
  }
});
