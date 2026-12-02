import type { ReactNode } from "react";

import { type MarkdownBlock, type MarkdownTable, columnAlignments, inlineRuns, markdownBlocks } from "@/domain/news/markdown";
import { cn } from "@/ui/cn";

/** Inline runs as React nodes. Links exist only for safe `http(s)` URLs; anything else is already plain text. */
function Inline({ text }: { text: string }) {
  return inlineRuns(text).map((run, index) => {
    let node: ReactNode = run.text;
    if (run.emphasis) node = <em>{node}</em>;
    if (run.strong) node = <strong className="font-semibold">{node}</strong>;
    if (run.href) {
      node = (
        <a href={run.href} rel="noopener noreferrer nofollow external" target="_blank" className="font-medium text-accent underline underline-offset-4">
          {node}
        </a>
      );
    }
    return <span key={index}>{node}</span>;
  });
}

type Group = { kind: "bullet" | "numbered"; blocks: MarkdownBlock[] } | { kind: "single"; block: MarkdownBlock };

function grouped(blocks: readonly MarkdownBlock[]): Group[] {
  const groups: Group[] = [];
  for (const block of blocks) {
    const list = block.kind.type === "bullet" || block.kind.type === "numbered" ? block.kind.type : undefined;
    const last = groups.at(-1);
    if (list && last && last.kind === list) last.blocks.push(block);
    else if (list) groups.push({ kind: list, blocks: [block] });
    else groups.push({ kind: "single", block });
  }
  return groups;
}

const TEXT_ALIGN = { leading: "text-left", center: "text-center", trailing: "text-right" } as const;
/** Short values (`182,3 mil milhões Kz`, `+3,95%`) never break; longer prose wraps. */
const keepsWhole = (cell: string) => cell.length <= 24;
/** Three or more columns stack below `sm`, where they would squeeze; two always fit. */
const stacks = (table: MarkdownTable) => table.header.length > 2;

/**
 * A data table the iOS reader's way: hairlines between rows, labels leading, figures trailing (tabular digits come
 * from `html`). Wide tables stack into one labelled group per row on phones instead of squeezing their columns.
 */
function Table({ table }: { table: MarkdownTable }) {
  const align = columnAlignments(table);
  const cell = (column: number, text: string) =>
    cn("px-3 py-3 align-baseline first:pl-0 last:pr-0", TEXT_ALIGN[align[column]], column === 0 ? "min-w-32" : keepsWhole(text) && "whitespace-nowrap");
  return (
    <>
      <div className={cn("overflow-x-auto", stacks(table) && "max-sm:hidden")}>
        <table className="w-full border-collapse font-display">
          <thead>
            <tr>
              {table.header.map((text, column) => (
                <th key={column} scope="col" className={cn(cell(column, text), "pt-0 font-sans text-secondary font-medium text-secondary-text")}>
                  <Inline text={text} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, index) => (
              <tr key={index} className="border-t border-hairline">
                {row.map((text, column) => (
                  <td key={column} className={cn(cell(column, text), column === 0 && "font-medium")}>
                    <Inline text={text} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {stacks(table) ? (
        <div className="flex flex-col sm:hidden">
          {table.rows.map((row, index) => (
            <div key={index} className="flex flex-col gap-2 border-t border-hairline py-3 first:border-t-0 first:pt-0">
              <p className="font-display font-medium">
                <Inline text={row[0]} />
              </p>
              <dl className="flex flex-col gap-1.5 font-display">
                {row.slice(1).map((text, offset) => {
                  const column = offset + 1;
                  const inline = align[column] !== "leading";
                  return (
                    <div key={column} className={inline ? "flex items-baseline justify-between gap-4" : "flex flex-col gap-0.5"}>
                      <dt className="font-sans text-secondary text-secondary-text">
                        <Inline text={table.header[column]} />
                      </dt>
                      <dd className={cn(inline && "text-right", inline && keepsWhole(text) && "whitespace-nowrap")}>
                        <Inline text={text} />
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}

function Block({ block }: { block: MarkdownBlock }) {
  const kind = block.kind;
  switch (kind.type) {
    case "table":
      return <Table table={kind.table} />;
    case "rule":
      return <hr className="border-separator" />;
    case "heading":
      return kind.level <= 2 ? (
        <h2 className="text-section text-primary-text">
          <Inline text={block.text} />
        </h2>
      ) : (
        <h3 className="text-body font-semibold text-primary-text">
          <Inline text={block.text} />
        </h3>
      );
    case "quote":
      return (
        <blockquote className="border-l-3 border-accent pl-3 text-secondary-text">
          <Inline text={block.text} />
        </blockquote>
      );
    default:
      return (
        <p>
          <Inline text={block.text} />
        </p>
      );
  }
}

/** The safe Markdown subset of iOS `NewsMarkdownView`: headings, paragraphs, quotes, lists, rules, tables, emphasis and safe links. */
export function NewsMarkdown({ markdown }: { markdown: string }) {
  return (
    <div className="flex flex-col gap-4 text-body leading-relaxed text-primary-text">
      {grouped(markdownBlocks(markdown)).map((group, index) =>
        group.kind === "single" ? (
          <Block key={group.block.id} block={group.block} />
        ) : group.kind === "bullet" ? (
          <ul key={`list-${index}`} className="flex list-disc flex-col gap-2 pl-6">
            {group.blocks.map((block) => (
              <li key={block.id}>
                <Inline text={block.text} />
              </li>
            ))}
          </ul>
        ) : (
          <ol
            key={`list-${index}`}
            start={group.blocks[0].kind.type === "numbered" ? group.blocks[0].kind.number : undefined}
            className="flex list-decimal flex-col gap-2 pl-6"
          >
            {group.blocks.map((block) => (
              <li key={block.id} value={block.kind.type === "numbered" ? block.kind.number : undefined}>
                <Inline text={block.text} />
              </li>
            ))}
          </ol>
        ),
      )}
    </div>
  );
}
