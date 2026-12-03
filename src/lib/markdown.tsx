import { Fragment, type ReactNode } from "react";

/**
 * A small Markdown renderer for the player guides in docs/guides. It covers
 * what those files use: headings, paragraphs, bullet and numbered lists,
 * tables, fenced code blocks, and inline bold, italics, code and links. It builds
 * React elements directly (no HTML strings), so nothing in a file can run
 * as code.
 */

export type MarkdownBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "table"; header: string[]; rows: string[][] }
  | { type: "code"; text: string };

const isTableDivider = (line: string) => /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);
const tableCells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
const bullet = /^\s*[-*]\s+(.*)$/;
const numbered = /^\s*\d+\.\s+(.*)$/;
const heading = /^(#{1,6})\s+(.*)$/;

export function parseMarkdown(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.trimStart().startsWith("```")) {
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].trimStart().startsWith("```"); i++) code.push(lines[i]);
      i++; // closing fence
      blocks.push({ type: "code", text: code.join("\n") });
      continue;
    }
    const title = heading.exec(line);
    if (title) {
      blocks.push({ type: "heading", level: title[1].length, text: title[2].trim() });
      i++;
      continue;
    }
    if (line.trimStart().startsWith("|") && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const header = tableCells(line);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i].trimStart().startsWith("|"); i++) rows.push(tableCells(lines[i]));
      blocks.push({ type: "table", header, rows });
      continue;
    }
    const listKind = bullet.test(line) ? bullet : numbered.test(line) ? numbered : null;
    if (listKind) {
      const items: string[] = [];
      while (i < lines.length && lines[i].trim()) {
        const item = listKind.exec(lines[i]);
        if (item) items.push(item[1].trim());
        else if (/^\s+/.test(lines[i]) && items.length) items[items.length - 1] += ` ${lines[i].trim()}`;
        else break;
        i++;
      }
      blocks.push({ type: "list", ordered: listKind === numbered, items });
      continue;
    }
    const text: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !heading.test(lines[i]) &&
      !lines[i].trimStart().startsWith("```") &&
      !bullet.test(lines[i]) &&
      !numbered.test(lines[i]) &&
      !(lines[i].trimStart().startsWith("|") && isTableDivider(lines[i + 1] ?? ""))
    )
      text.push(lines[i++].trim());
    blocks.push({ type: "paragraph", text: text.join(" ") });
  }
  return blocks;
}

/** A link to another guide (a sibling .md file) is handled in the app; others open in a new tab. */
export type LinkHandler = (target: string) => void;

const inline = /(`[^`]+`)|(\*\*.+?\*\*)|(\[[^\]]+\]\([^)\s]+\))|(\*[^*\s][^*]*?\*)/g;

export function renderInline(text: string, onGuideLink?: LinkHandler, keyPrefix = ""): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(inline)) {
    const start = match.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    const key = `${keyPrefix}${index++}`;
    const token = match[0];
    if (match[1]) out.push(<code key={key}>{token.slice(1, -1)}</code>);
    else if (match[2]) out.push(<strong key={key}>{renderInline(token.slice(2, -2), onGuideLink, `${key}-`)}</strong>);
    else if (match[4]) out.push(<em key={key}>{renderInline(token.slice(1, -1), onGuideLink, `${key}-`)}</em>);
    else {
      const [, label, href] = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token)!;
      const guide = /^([\w-]+)\.md$/.exec(href);
      if (guide && onGuideLink)
        out.push(
          <button key={key} type="button" className="guide-link" onClick={() => onGuideLink(guide[1])}>
            {renderInline(label, undefined, `${key}-`)}
          </button>,
        );
      else if (/^https?:\/\//.test(href))
        out.push(
          <a key={key} href={href} target="_blank" rel="noopener noreferrer">
            {renderInline(label, undefined, `${key}-`)}
          </a>,
        );
      // Any other relative link has nowhere to go in the app: keep the words.
      else out.push(<Fragment key={key}>{renderInline(label, undefined, `${key}-`)}</Fragment>);
    }
    last = start + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({
  source,
  onGuideLink,
  titleId,
}: {
  source: string;
  onGuideLink?: LinkHandler;
  /** id for the first heading, so a dialog can be labelled by it. */
  titleId?: string;
}) {
  const blocks = parseMarkdown(source);
  return (
    <>
      {blocks.map((block, b) => {
        const key = `b${b}`;
        const text = (value: string) => renderInline(value, onGuideLink, `${key}-`);
        switch (block.type) {
          case "heading": {
            const Tag = `h${Math.min(block.level, 4)}` as "h1" | "h2" | "h3" | "h4";
            return (
              <Tag key={key} id={b === 0 && titleId ? titleId : undefined}>
                {text(block.text)}
              </Tag>
            );
          }
          case "paragraph":
            return <p key={key}>{text(block.text)}</p>;
          case "list": {
            const Tag = block.ordered ? "ol" : "ul";
            return (
              <Tag key={key}>
                {block.items.map((item, n) => (
                  <li key={n}>{renderInline(item, onGuideLink, `${key}-${n}-`)}</li>
                ))}
              </Tag>
            );
          }
          case "table":
            return (
              <div key={key} className="guide-table">
                <table>
                  <thead>
                    <tr>
                      {block.header.map((cell, n) => (
                        <th key={n} scope="col">
                          {renderInline(cell, onGuideLink, `${key}-h${n}-`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, n) => (
                          <td key={n}>{renderInline(cell, onGuideLink, `${key}-${r}-${n}-`)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "code":
            return (
              <pre key={key} tabIndex={0}>
                <code>{block.text}</code>
              </pre>
            );
        }
      })}
    </>
  );
}
