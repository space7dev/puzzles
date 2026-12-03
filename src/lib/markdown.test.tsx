import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown, parseMarkdown } from "./markdown";
import { games } from "../games/registry";

test("parses the block types the guides use", () => {
  const blocks = parseMarkdown(
    [
      "# Title",
      "",
      "A paragraph",
      "that wraps.",
      "",
      "- one",
      "- two",
      "  continued",
      "",
      "1. first",
      "2. second",
      "",
      "| A | B |",
      "| --- | --- |",
      "| 1 | 2 |",
      "",
      "```",
      " x | y",
      "```",
      "### Small",
    ].join("\n"),
  );
  assert.deepEqual(blocks, [
    { type: "heading", level: 1, text: "Title" },
    { type: "paragraph", text: "A paragraph that wraps." },
    { type: "list", ordered: false, items: ["one", "two continued"] },
    { type: "list", ordered: true, items: ["first", "second"] },
    { type: "table", header: ["A", "B"], rows: [["1", "2"]] },
    { type: "code", text: " x | y" },
    { type: "heading", level: 3, text: "Small" },
  ]);
});

test("renders inline bold, code and links safely", () => {
  const html = renderToStaticMarkup(
    <Markdown
      source={"See **bold `code`**, *a thought*, [Sudoku](sudoku.md), [site](https://example.com) and [elsewhere](../x/y.txt). <b>raw</b> 2 * 3 * 4"}
      onGuideLink={() => {}}
    />,
  );
  assert.match(html, /<strong>bold <code>code<\/code><\/strong>/);
  assert.match(html, /<em>a thought<\/em>/);
  assert.match(html, /2 \* 3 \* 4/, "lone asterisks stay as they are");
  assert.match(html, /<button type="button" class="guide-link">Sudoku<\/button>/);
  assert.match(html, /<a href="https:\/\/example.com" target="_blank" rel="noopener noreferrer">site<\/a>/);
  assert.match(html, /and elsewhere\./, "other relative links keep their words");
  assert.match(html, /&lt;b&gt;raw&lt;\/b&gt;/, "HTML in a guide is shown as text, never run");
});

test("every game has a guide, and every guide renders", () => {
  for (const game of games) {
    const path = `docs/guides/${game.guide}.md`;
    assert.ok(fs.existsSync(path), `${game.name} guide at ${path}`);
    const source = fs.readFileSync(path, "utf8");
    const blocks = parseMarkdown(source);
    assert.equal(blocks[0].type, "heading");
    assert.equal((blocks[0] as { text: string }).text, game.name, "the guide's title is the game's name");
    assert.ok(blocks.some((b) => b.type === "heading" && b.level === 2 && /How to/.test(b.text)));
    renderToStaticMarkup(<Markdown source={source} onGuideLink={() => {}} />);
  }
  // Links between guides point at files that exist.
  for (const file of fs.readdirSync("docs/guides")) {
    const source = fs.readFileSync(`docs/guides/${file}`, "utf8");
    for (const [, target] of source.matchAll(/\]\(([\w-]+\.md)\)/g))
      assert.ok(fs.existsSync(`docs/guides/${target}`), `${file} links to ${target}`);
  }
});
