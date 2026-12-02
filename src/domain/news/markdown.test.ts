import { describe, expect, it } from "vitest";

import { decodeNewsArticle } from "./article";
import { columnAlignments, inlineRuns, markdownBlocks, safeURL } from "./markdown";

// Ports NewsMarkdownTests.swift case for case.
describe("news markdown", () => {
  it("supported blocks", () => {
    const blocks = markdownBlocks("# Heading\n\nParagraph **bold**.\nNext line.\n\n- Item\n2. Second\n> Quote\n\n---");
    expect(blocks.map((block) => block.kind)).toEqual([
      { type: "heading", level: 1 },
      { type: "paragraph" },
      { type: "bullet" },
      { type: "numbered", number: 2 },
      { type: "quote" },
      { type: "rule" },
    ]);
    expect(blocks[1].text).toBe("Paragraph **bold**. Next line.");
  });

  it("pipe tables", () => {
    const blocks = markdownBlocks(
      "Antes da tabela.\n| Empresa | Lucro | Variação |\n| :--- | :-: | --- |\n| **BFA** | 182,3 mil milhões Kz | +5% | extra |\nENSA \\| Seguros | 5,6 mil milhões Kz\nDepois.",
    );
    expect(blocks.map((block) => block.kind)).toEqual([
      { type: "paragraph" },
      {
        type: "table",
        table: {
          header: ["Empresa", "Lucro", "Variação"],
          alignments: ["leading", "center", "automatic"],
          rows: [
            ["**BFA**", "182,3 mil milhões Kz", "+5%"],
            ["ENSA | Seguros", "5,6 mil milhões Kz", ""],
          ],
        },
      },
      { type: "paragraph" },
    ]);
  });

  it("lone pipe line stays a paragraph", () => {
    const blocks = markdownBlocks("Taxa | Antes\nSubiu para 15%.");
    expect(blocks.map((block) => block.kind)).toEqual([{ type: "paragraph" }]);
    expect(blocks[0].text).toBe("Taxa | Antes Subiu para 15%.");
  });

  // Published articles: angola-180-milhoes-usd-10-por-cento-de-beers (empty header cell) and
  // bna-reserva-capital-bancos-sistemicos-2027 (a prose column beside figures).
  it("published tables: labels lead, figures trail, prose leads", () => {
    const [empty] = markdownBlocks("|  | Valor |\n| --- | --- |\n| Diferença | ~62 milhões USD |");
    const [reserve] = markdownBlocks(
      "| Escalão | Taxa | Bancos |\n| --- | --- | --- |\n| Cluster 3 | 2,00% | Banco Angolano de Investimentos (BAI), Banco de Fomento Angola (BFA) |\n| Cluster 2 | 1,50% | Banco BIC, Standard Bank de Angola |",
    );
    if (empty.kind.type !== "table" || reserve.kind.type !== "table") throw new Error("not a table");
    expect(empty.kind.table.header).toEqual(["", "Valor"]);
    expect(empty.text).toBe("Valor Diferença ~62 milhões USD");
    expect(columnAlignments(empty.kind.table)).toEqual(["leading", "trailing"]);
    expect(columnAlignments(reserve.kind.table)).toEqual(["leading", "trailing", "leading"]);
  });

  it("unsafe links are never interactive", () => {
    for (const value of ["javascript:alert(1)", "data:text/html,test", "file:///etc/passwd", "//example.com", "https://user:password@example.com"]) {
      expect(safeURL(value), value).toBeUndefined();
    }
    const result = inlineRuns("[unsafe](javascript:alert)");
    expect(result.every((run) => run.href === undefined)).toBe(true);
    expect(safeURL("https://www.bodiva.ao/announcement")).toBeDefined();
  });

  it("inline emphasis and links remain native", () => {
    const result = inlineRuns("**Bold** and *italic* [source](https://example.com)");
    expect(result.map((run) => run.text).join("")).toBe("Bold and italic source");
    expect(result.some((run) => run.href !== undefined && new URL(run.href).host === "example.com")).toBe(true);
    expect(result.some((run) => run.strong)).toBe(true);
  });

  it("article decodes database relationships", () => {
    const article = decodeNewsArticle(
      JSON.parse(
        '{"id":"ee000000-0000-4000-8000-000000000021","slug":"test","title":"Title","summary":"Summary","body_markdown":"## Body","published_at":"2026-09-19T12:00:00Z","news_article_categories":[{"news_categories":{"name":"Dividendos"}}],"news_article_sources":[{"source_url":"https://example.com","source_title":null,"is_primary":true,"news_sources":{"name":"BODIVA"}}],"news_article_securities":[{"securities":{"id":"ee000000-0000-4000-8000-000000000022","symbol":"BFAAAAA","name":null}}] }',
      ),
    );
    expect(article?.categories[0]).toBe("Dividendos");
    expect(article?.sources[0]?.isPrimary).toBe(true);
    expect(article?.bodyMarkdown).toBe("## Body");
  });
});
