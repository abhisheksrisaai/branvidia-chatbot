import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MessageContent } from "../../src/features/chat/message-content";
describe("safe assistant formatting", () => {
  it("renders bold and lists without literal emphasis markers", () => {
    const html = renderToStaticMarkup(createElement(MessageContent, { text: "**Business summary**\n\n- First step\n- Second step\n\n[Branvidia](https://www.branvidia.com/)" }));
    expect(html).toContain("<strong>Business summary</strong>");
    expect(html).not.toContain("**"); expect(html).toContain("<ul>"); expect(html).toContain('rel="noreferrer"');
  });
  it("escapes raw HTML and prevents unsafe link destinations", () => {
    const html = renderToStaticMarkup(createElement(MessageContent, { text: '<b>literal markup</b> [unsafe](javascript:alert) [private](https://user:pass@example.com)' }));
    expect(html).not.toContain("<b>"); expect(html).toContain("&lt;b&gt;");
    expect(html).not.toContain('href="javascript'); expect(html).not.toContain('href="https://user:pass');
  });
});
