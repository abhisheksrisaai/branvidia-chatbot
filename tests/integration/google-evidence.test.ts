import { afterEach, describe, expect, it, vi } from "vitest";
import { readGoogleEvidence, safeGoogleImage } from "../../src/server/google/evidence";
const signal = () => new AbortController().signal;
afterEach(() => vi.unstubAllGlobals());
describe("live Google evidence boundary", () => {
  it("paginates and deduplicates review samples without reviewer identity", async () => {
    const get = vi.fn(async (url: URL) => url.pathname.endsWith("reviews") ? url.searchParams.has("pageToken") ? { reviews: [{ reviewId: "x", starRating: "FIVE", comment: "Fresh" }, { reviewId: "y", starRating: "ONE", comment: "Wait" }] } : { reviews: [{ reviewId: "x", starRating: "FIVE", comment: "Fresh", reviewer: { displayName: "Private" } }], nextPageToken: "two" } : {});
    const result = await readGoogleEvidence("accounts/1/locations/2", get, signal());
    expect(result.reviews).toHaveLength(2); expect(result.reviewsComplete).toBe(true); expect(JSON.stringify(result)).not.toContain("Private"); expect(get.mock.calls[1][0].searchParams.get("pageToken")).toBe("two");
  });
  it("reports quota-denied evidence as unavailable and never inserts demo records", async () => {
    const result = await readGoogleEvidence("accounts/1/locations/2", async () => { throw Object.assign(new Error("private provider response"), { code: "GOOGLE_RATE_LIMIT" }); }, signal());
    expect(result.reviews).toEqual([]); expect(result.photos).toEqual([]); expect(result.reviewsComplete).toBe(false); expect(result.warnings.join()).not.toContain("private provider"); expect(result.warnings.join()).toContain("no demo records");
  });
  it("rejects revoked access rather than treating it as missing content", async () => {
    await expect(readGoogleEvidence("accounts/1/locations/2", async () => { throw Object.assign(new Error(), { code: "GOOGLE_RECONNECT_REQUIRED" }); }, signal())).rejects.toMatchObject({ code: "GOOGLE_RECONNECT_REQUIRED" });
  });
  it("blocks arbitrary media destinations, redirects and unsupported content; sends no OAuth bearer to images", async () => {
    expect(safeGoogleImage("https://localhost/p")).toBeNull(); expect(safeGoogleImage("https://googleusercontent.com.evil.test/p")).toBeNull(); expect(safeGoogleImage("https://user@lh3.googleusercontent.com/p")).toBeNull(); expect(safeGoogleImage("http://lh3.googleusercontent.com/p")).toBeNull();
    const fetcher = vi.fn(async () => new Response("<html>", { headers: { "content-type": "text/html" } })); vi.stubGlobal("fetch", fetcher);
    const result = await readGoogleEvidence("accounts/1/locations/2", async url => url.pathname.endsWith("media") ? { mediaItems: [{ name: "a", mediaFormat: "PHOTO", googleUrl: "https://lh3.googleusercontent.com/p" }, { name: "b", mediaFormat: "PHOTO", googleUrl: "https://127.0.0.1/private" }] } : {}, signal());
    expect(fetcher).toHaveBeenCalledTimes(1); expect(fetcher.mock.calls[0]).toHaveLength(2); expect(result.photos.every(p => !p.image)).toBe(true);
    const init = (fetcher.mock.calls[0] as unknown as [URL, RequestInit])[1]; expect(init.headers).toBeUndefined(); expect(init.redirect).toBe("error");
  });
});

it("retains real review evidence when all image downloads fail", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("download timeout"); }));
  const result = await readGoogleEvidence("accounts/1/locations/2", async url => url.pathname.endsWith("reviews") ? { reviews: [{ reviewId: "one", starRating: "FIVE", comment: "Fresh fruit" }] } : { mediaItems: Array.from({ length: 6 }, (_, index) => ({ name: `p${index}`, mediaFormat: "PHOTO", googleUrl: `https://lh3.googleusercontent.com/p${index}` })) }, signal());
  expect(result.reviews[0].text).toBe("Fresh fruit"); expect(result.photos).toHaveLength(6); expect(result.photos.filter(p => p.image)).toHaveLength(0); expect(result.reviewsComplete).toBe(true);
});
it("rejects oversized streamed photo bodies without Content-Length and preserves reviews", async () => {
  let cancelled = false;
  vi.stubGlobal("fetch", vi.fn(async () => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(2_000_000)); controller.enqueue(new Uint8Array(2_000_000)); },
    cancel() { cancelled = true; },
  }), { headers: { "content-type": "image/jpeg" } })));
  const result = await readGoogleEvidence("accounts/1/locations/2", async url => url.pathname.endsWith("reviews") ? { reviews: [{ reviewId: "one", starRating: "FIVE", comment: "Fresh fruit" }] } : { mediaItems: [{ name: "photo", mediaFormat: "PHOTO", googleUrl: "https://lh3.googleusercontent.com/photo" }] }, signal());
  expect(result.reviews[0].text).toBe("Fresh fruit"); expect(result.photos[0].image).toBeUndefined(); expect(cancelled).toBe(true);
});
