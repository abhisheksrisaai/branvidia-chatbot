import type { ReactNode } from "react";

/** A small formatting renderer: React escapes text and never interprets HTML. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\([^\s)]+\))/g).map((token, index) => {
    if (token.startsWith("**") && token.endsWith("**")) return <strong key={index}>{token.slice(2, -2)}</strong>;
    if (token.startsWith("`") && token.endsWith("`")) return <code key={index}>{token.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
    if (link) {
      try {
        const url = new URL(link[2]);
        if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password)
          return <a key={index} href={url.href} target="_blank" rel="noreferrer">{link[1]}</a>;
      } catch { /* Unsupported destinations remain plain text. */ }
      return <span key={index}>{link[1]}</span>;
    }
    return token;
  });
}
export function MessageContent({ text }: { text: string }) {
  return <div className="message-content">{text.split(/\n\s*\n/).map((block, index) => {
    const lines = block.split("\n");
    if (lines.every(line => /^\s*[-*]\s+/.test(line))) return <ul key={index}>{lines.map((line, item) => <li key={item}>{inline(line.replace(/^\s*[-*]\s+/, ""))}</li>)}</ul>;
    if (lines.every(line => /^\s*\d+[.)]\s+/.test(line))) return <ol key={index}>{lines.map((line, item) => <li key={item}>{inline(line.replace(/^\s*\d+[.)]\s+/, ""))}</li>)}</ol>;
    return <p key={index}>{inline(block)}</p>;
  })}</div>;
}
