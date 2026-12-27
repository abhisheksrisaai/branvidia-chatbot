import { ChatError } from "@/server/chat/store";
import type {
  GoogleAccountsResponse,
  GoogleLocationsResponse,
  GoogleProfile,
} from "@/contracts/google";

/** Fictional, application-owned fixtures. Never used by the live Google adapter. */
const ACCOUNT = "accounts/900000000000000001";
const locations = [
  {
    name: "locations/900000000000000101",
    title: "Orchard Grove Market — demo",
    address: "12 Sample Market Road, Demo District, Bengaluru, Karnataka, IN",
  },
  {
    name: "locations/900000000000000102",
    title: "Orchard Grove Market East — demo",
    address: "8 Example Lane, Demo District East, Bengaluru, Karnataka, IN",
  },
];
export function demoAccounts(): GoogleAccountsResponse {
  return {
    accounts: [
      { name: ACCOUNT, displayName: "Demo account — fictional", type: "DEMO" },
    ],
    complete: true,
  };
}
export function demoLocations(accountName: string): GoogleLocationsResponse {
  if (accountName !== ACCOUNT)
    throw new ChatError(
      "GOOGLE_ACCOUNT_FORBIDDEN",
      "Choose the fictional account shown in this demo.",
      403,
    );
  return {
    locations: locations.map((location) => ({ ...location, category: "Fruit and vegetable shop" })),
    complete: true,
  };
}
export function demoProfile(
  accountName: string,
  locationName: string,
): GoogleProfile {
  const location = demoLocations(accountName).locations.find(
    (item) => item.name === locationName,
  );
  if (!location)
    throw new ChatError(
      "GOOGLE_LOCATION_FORBIDDEN",
      "Choose a fictional Business Profile shown in this demo.",
      403,
    );
  return {
    ...location,
    source: "demo",
    accountName,
    retrievedAt: new Date().toISOString(),
    category: "Fruit and vegetable shop",
    description:
      "Fictional neighbourhood market offering seasonal fruit, vegetable baskets and weekly family produce boxes. This profile is demonstration data; no Google account was connected.",
    website: "https://example.com",
    phone: null,
    hours: ["MONDAY–SATURDAY 08:00–20:00", "SUNDAY 09:00–14:00"],
    mapsUrl: null,
  };
}
