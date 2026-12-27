/** Public Google contract. OAuth credentials and tokens never cross this boundary. */
export type GoogleAccount = {
  name: string;
  displayName: string;
  type: string;
};
export type GoogleLocation = {
  category?: string | null;
  name: string;
  title: string;
  address: string;
};
export type GoogleProfile = GoogleLocation & {
  source: "google" | "demo";
  accountName: string;
  retrievedAt: string;
  category: string | null;
  description: string | null;
  website: string | null;
  phone: string | null;
  hours: string[];
  mapsUrl: string | null;
};
export type GoogleStatus = {
  configured: boolean;
  connection: "disconnected" | "connected" | "reconnect_required" | "demo";
  consent: "not_decided" | "accepted" | "declined";
  selectedProfile: GoogleProfile | null;
  issue?: { code: string; message: string };
};
export type GoogleAccountsResponse = { accounts: GoogleAccount[]; complete: boolean };
export type GoogleLocationsResponse = { locations: GoogleLocation[]; complete: boolean };
