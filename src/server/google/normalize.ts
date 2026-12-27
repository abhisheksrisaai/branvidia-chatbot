import { z } from "zod";
import type {
  GoogleAccount,
  GoogleLocation,
  GoogleProfile,
} from "@/contracts/google";

export const accountNameSchema = z.string().regex(/^accounts\/[0-9]{1,40}$/);
export const locationNameSchema = z.string().regex(/^locations\/[0-9]{1,40}$/);
const text = z.string().max(20000);
const addressSchema = z.object({
  addressLines: z.array(text).max(20).optional(),
  locality: text.optional(),
  administrativeArea: text.optional(),
  postalCode: text.optional(),
  regionCode: text.optional(),
});
export const accountSchema = z.object({
  name: accountNameSchema,
  accountName: text.optional(),
  type: text.optional(),
});
export const locationSchema = z.object({
  name: locationNameSchema,
  title: text.optional(),
  storefrontAddress: addressSchema.optional(),
  categories: z
    .object({
      primaryCategory: z.object({ displayName: text.optional() }).optional(),
    })
    .optional(),
  profile: z.object({ description: text.optional() }).optional(),
  websiteUri: text.optional(),
  phoneNumbers: z.object({ primaryPhone: text.optional() }).optional(),
  regularHours: z
    .object({
      periods: z
        .array(
          z.object({
            openDay: text.optional(),
            closeDay: text.optional(),
            openTime: z
              .object({
                hours: z.number().optional(),
                minutes: z.number().optional(),
              })
              .optional(),
            closeTime: z
              .object({
                hours: z.number().optional(),
                minutes: z.number().optional(),
              })
              .optional(),
          }),
        )
        .max(100)
        .optional(),
    })
    .optional(),
  metadata: z.object({ mapsUri: text.optional() }).optional(),
});
export const accountsPageSchema = z.object({
  accounts: z.array(accountSchema).max(100).optional(),
  nextPageToken: z.string().max(10000).optional(),
});
export const locationsPageSchema = z.object({
  locations: z.array(locationSchema).max(1000).optional(),
  nextPageToken: z.string().max(10000).optional(),
});
type RawLocation = z.infer<typeof locationSchema>;
function address(location: RawLocation) {
  const a = location.storefrontAddress;
  return a
    ? [
        ...(a.addressLines || []),
        a.locality,
        a.administrativeArea,
        a.postalCode,
        a.regionCode,
      ]
        .filter(Boolean)
        .join(", ")
    : "";
}
function webUrl(value?: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
export function normalizeAccount(
  raw: z.infer<typeof accountSchema>,
): GoogleAccount {
  return {
    name: raw.name,
    displayName: raw.accountName || "Business account",
    type: raw.type || "UNKNOWN",
  };
}
export function normalizeLocation(raw: RawLocation): GoogleLocation {
  return {
    name: raw.name,
    title: raw.title || "Untitled business",
    address: address(raw),
    ...(raw.categories?.primaryCategory?.displayName ? { category: raw.categories.primaryCategory.displayName } : {}),
  };
}
export function normalizeProfile(
  raw: RawLocation,
  accountName: string,
): GoogleProfile {
  const formatTime = (time?: { hours?: number; minutes?: number }) =>
    time
      ? `${String(time.hours ?? 0).padStart(2, "0")}:${String(time.minutes ?? 0).padStart(2, "0")}`
      : "Not provided";
  return {
    ...normalizeLocation(raw),
    source: "google",
    accountName,
    retrievedAt: new Date().toISOString(),
    category: raw.categories?.primaryCategory?.displayName || null,
    description: raw.profile?.description || null,
    website: webUrl(raw.websiteUri),
    phone: raw.phoneNumbers?.primaryPhone || null,
    mapsUrl: webUrl(raw.metadata?.mapsUri),
    hours: (raw.regularHours?.periods || []).map(
      (period) =>
        `${period.openDay || "Day not provided"} ${formatTime(period.openTime)} – ${period.closeDay || period.openDay || "Day not provided"} ${formatTime(period.closeTime)}`,
    ),
  };
}
