import { Fragment, type ReactNode } from "react";

/** A small, safe Markdown renderer for lesson text: paragraphs, ### headings, - and 1. lists, **bold**, *italic*.
 *  It builds React elements only (never raw HTML), so lesson text can't inject markup. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[2]) out.push(<strong key={k++}>{m[2]}</strong>);
    else if (m[3]) out.push(<em key={k++}>{m[3]}</em>);
    else if (m[4]) out.push(<code key={k++}>{m[4]}</code>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/);
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split("\n").filter((l) => l.trim());
        if (!lines.length) return null;
        if (/^#{1,6}\s/.test(lines[0]) && lines.length === 1) return <h3 key={i}>{inline(lines[0].replace(/^#+\s*/, ""))}</h3>;
        if (lines.every((l) => /^\s*[-*]\s+/.test(l)))
          return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*]\s+/, ""))}</li>)}</ul>;
        if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l)))
          return <ol key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*\d+[.)]\s+/, ""))}</li>)}</ol>;
        if (/^#{1,6}\s/.test(lines[0]))
          return (
            <Fragment key={i}>
              <h3>{inline(lines[0].replace(/^#+\s*/, ""))}</h3>
              <p>{inline(lines.slice(1).join(" "))}</p>
            </Fragment>
          );
        return <p key={i}>{inline(lines.join(" "))}</p>;
      })}
    </>
  );
}
