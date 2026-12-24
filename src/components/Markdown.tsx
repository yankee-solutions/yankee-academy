import { Fragment, useState, type ReactNode } from "react";

/** A small, safe Markdown renderer for lesson text: paragraphs, ### headings, - and 1. lists, **bold**, *italic*, `code`
 *  and ``` fenced code blocks (shown with a Copy button).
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

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* clipboard blocked */ }
  };
  return (
    <div className="codeblock">
      <button type="button" className="copy" onClick={copy} aria-label="Copy code">{copied ? "Copied" : "Copy"}</button>
      <pre><code>{code}</code></pre>
    </div>
  );
}

export function Markdown({ text }: { text: string }) {
  // Pull out fenced code first (it may contain blank lines), then treat the rest as normal blocks.
  const parts = text.replace(/\r/g, "").split(/^```[a-z]*\n([\s\S]*?)^```\s*$/m);
  return (
    <>
      {parts.map((part, pi) =>
        pi % 2 === 1 ? <CodeBlock key={"c" + pi} code={part.replace(/\n$/, "")} /> : <Fragment key={"t" + pi}><Blocks text={part} /></Fragment>,
      )}
    </>
  );
}

function Blocks({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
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
