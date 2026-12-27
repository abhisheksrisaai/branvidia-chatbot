import { describe, expect, it } from "vitest";
import { parseEnvironment } from "../../src/config/environment";
describe("environment boundary", () => {
  it("supports a credential-free UI foundation", () => {
    expect(parseEnvironment({})).toEqual({ APP_URL: "http://localhost:3000" });
  });
  it("accepts a production HTTPS origin", () => {
    expect(parseEnvironment({ APP_URL: "https://example.com" }).APP_URL).toBe(
      "https://example.com",
    );
  });
  it.each(["not-a-url", "javascript:alert(1)", "file:///private/secret"])(
    "rejects invalid or unsafe URL without echoing input",
    (value) => {
      expect(() => parseEnvironment({ APP_URL: value })).toThrow(
        "Invalid application configuration: APP_URL must be an HTTP(S) URL.",
      );
      try {
        parseEnvironment({ APP_URL: value });
      } catch (error) {
        expect(String(error)).not.toContain(value);
      }
    },
  );
});
