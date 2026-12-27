import { z } from "zod";
export type ReviewEvidence = { id: string; rating: number; text: string; date: string };
export type PhotoEvidence = { id: string; caption: string; url: string; image?: Buffer; mediaType?: string };
export type GoogleEvidence = { reviews: ReviewEvidence[]; photos: PhotoEvidence[]; reviewsComplete: boolean; mediaComplete: boolean; warnings: string[]; collectedAt: string };
const page = z.object({ nextPageToken: z.string().max(4096).optional(), reviews: z.array(z.object({ reviewId: z.string().max(1000), starRating: z.enum(["ONE", "TWO", "THREE", "FOUR", "FIVE"]), comment: z.string().max(20000).optional(), updateTime: z.string().optional(), createTime: z.string().optional() })).max(50).optional(), mediaItems: z.array(z.object({ name: z.string(), mediaFormat: z.string().optional(), googleUrl: z.string().optional(), thumbnailUrl: z.string().optional(), description: z.string().max(4000).optional(), locationAssociation: z.object({ category: z.string().optional() }).optional() })).max(100).optional() });
/** Only Google-hosted image URLs returned by the authenticated media API are fetched. */
export function safeGoogleImage(value: string): URL | null {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password && !url.port && /(^|\.)googleusercontent\.com$/.test(url.hostname) ? url : null; } catch { return null; }
}
export async function readGoogleEvidence(parent: string, get: (url: URL) => Promise<unknown>, signal: AbortSignal, onStage?: (stage: "reviews" | "photos") => void): Promise<GoogleEvidence> {
  const result: GoogleEvidence = { reviews: [], photos: [], reviewsComplete: false, mediaComplete: false, warnings: [], collectedAt: new Date().toISOString() };
  for (const kind of ["reviews", "media"] as const) {
    onStage?.(kind === "reviews" ? "reviews" : "photos");
    let next: string | undefined; const seen = new Set<string>(); const ids = new Set<string>();
    try {
      for (let index = 0; index < 3; index++) {
        signal.throwIfAborted(); const url = new URL(`https://mybusiness.googleapis.com/v4/${parent}/${kind}`); url.searchParams.set("pageSize", kind === "reviews" ? "50" : "100"); if (next) url.searchParams.set("pageToken", next);
        const data = page.parse(await get(url));
        if (kind === "reviews") for (const review of data.reviews || []) { if (ids.has(review.reviewId)) continue; ids.add(review.reviewId); result.reviews.push({ id: `review-${result.reviews.length + 1}`, rating: ({ ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 } as Record<string, number>)[review.starRating] || 0, text: (review.comment || "").slice(0, 4000), date: review.updateTime || review.createTime || "Date unavailable" }); }
        else for (const photo of data.mediaItems || []) { if (ids.has(photo.name) || photo.mediaFormat !== "PHOTO") continue; ids.add(photo.name); const imageUrl = safeGoogleImage(photo.googleUrl || photo.thumbnailUrl || ""); result.photos.push({ id: `photo-${result.photos.length + 1}`, caption: photo.description || photo.locationAssociation?.category || "Business photo", url: imageUrl?.href || "" }); }
        next = data.nextPageToken; if (!next) { if (kind === "reviews") result.reviewsComplete = true; else result.mediaComplete = true; break; } if (seen.has(next)) break; seen.add(next);
      }
    } catch (error) { if (signal.aborted) throw error; const code = (error as { code?: string }).code; if (["GOOGLE_RECONNECT_REQUIRED", "GOOGLE_CONNECTION_CHANGED", "GOOGLE_ACCOUNT_FORBIDDEN", "GOOGLE_LOCATION_FORBIDDEN"].includes(code || "")) throw error; result.warnings.push(`${kind === "reviews" ? "Reviews" : "Owner media"} could not be fully retrieved${code === "GOOGLE_RATE_LIMIT" ? ": Google quota was reached; API approval may be required" : code === "GOOGLE_API_DENIED" ? ": Google denied access; check API approval, enablement and profile permissions" : ""}; no demo records were substituted.`); }
  }
  const fetched = result.reviews.length;
  let remaining = 40000; let clipped = false;
  result.reviews = result.reviews.slice(0, 40).flatMap(review => { if (remaining <= 0) return []; const text = review.text.slice(0, Math.min(2000, remaining)); if (text.length < review.text.length) clipped = true; remaining -= text.length; return [{ ...review, text }]; });
  if (result.reviews.length < fetched || clipped) { result.reviewsComplete = false; result.warnings.push(`Only ${result.reviews.length} of ${fetched} retrieved reviews are included in the bounded AI sample; comments may be truncated.`); }
  result.warnings.push("Media coverage is the owner-media API sample, not all customer photos. At most 150 reviews and 300 media records were retrieved; at most 6 photos are inspected.");
  for (let offset = 0; offset < Math.min(6, result.photos.length); offset += 3) await Promise.all(result.photos.slice(offset, Math.min(offset + 3, 6)).map(async photo => {
    signal.throwIfAborted(); const url = safeGoogleImage(photo.url); if (!url) return;
    try {
      const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]), redirect: "error", cache: "no-store" });
      const mediaType = response.headers.get("content-type")?.split(";")[0] || "";
      if (!response.ok || !["image/jpeg", "image/png", "image/webp"].includes(mediaType) || Number(response.headers.get("content-length") || 0) > 3_000_000) { await response.body?.cancel(); return; }
      const reader = response.body?.getReader(); if (!reader) return; const chunks: Uint8Array[] = []; let size = 0;
      try { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 3_000_000) { await reader.cancel(); throw new Error("Image too large"); } chunks.push(value); } } finally { reader.releaseLock(); }
      photo.image = Buffer.concat(chunks); photo.mediaType = mediaType;
    } catch (error) { if (signal.aborted) throw error; }
  }));
  return result;
}
