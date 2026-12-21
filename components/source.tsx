"use client";

import { useEffect, useRef } from "react";
import type { Finding, Span } from "@/lib/model";

export type Location = { id: string; start: number; end: number };
export type Locate = (row: Finding, quote: Span) => void;
export function Citations({ row, locate }: { row: Finding; locate: Locate }) {
  if (!row.quotes.length) return null;
  return (
    <div className="citations">
      {row.quotes.map((q) => (
        <button className="quote" key={q.start} onClick={() => locate(row, q)}>
          “{q.text}”
        </button>
      ))}
    </div>
  );
}

export function Source({
  text,
  rows,
  selected,
  jump,
}: {
  text: string;
  rows: Finding[];
  selected: Location | null;
  jump: (row: Finding) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selected) return;
    const timer = requestAnimationFrame(() => {
      const el = ref.current?.querySelector<HTMLElement>("[aria-current=true]");
      if (el && el.getClientRects().length) {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "nearest" });
      }
    });
    return () => cancelAnimationFrame(timer);
  }, [selected]);
  // Prioritize the selected citation, including when two fields share a sentence.
  const ranges = rows
    .flatMap((row) =>
      row.quotes.map((q) => ({
        ...q,
        row,
        active: selected?.id === row.id && selected.start === q.start,
      })),
    )
    .sort((a, b) => Number(b.active) - Number(a.active) || a.start - b.start || a.end - b.end);
  const active = ranges.find((r) => r.active);
  const visible = ranges
    .filter((r) => !active || r === active || r.end <= active.start || r.start >= active.end)
    .sort((a, b) => a.start - b.start);
  let end = 0;
  const nodes = visible.map((q) => {
    if (q.start < end) return null;
    const gap = text.slice(end, q.start);
    end = q.end;
    return (
      <span key={q.start}>
        {gap}
        <button
          aria-current={q.active}
          className={q.row.status.toLowerCase()}
          onClick={() => jump(q.row)}
          title={"View " + q.row.name}
        >
          {q.text}
        </button>
      </span>
    );
  });
  return (
    <div className="source-text" ref={ref}>
      {nodes}
      {text.slice(end)}
    </div>
  );
}
