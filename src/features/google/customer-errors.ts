/** UI wording only: server codes and original diagnostic messages stay unchanged. */
export function googleCustomerError(code: string | undefined, detail: string) {
  if (code === "GOOGLE_RECONNECT_REQUIRED" || /expired|revoked|reconnect/i.test(detail)) return "Your Google connection needs renewing. Connect Google again, or explore the demo.";
  if (code === "BUSINESS_CONFIRMATION_REQUIRED" || /confirm.*business|business.*confirm/i.test(detail)) return "Confirm your business details first, then choose a profile.";
  if (/cancel/i.test(detail)) return "Google connection was cancelled. Your conversation is still here.";
  if (code === "GOOGLE_NOT_CONFIGURED" || /not configured|needs setup/i.test(detail)) return "Google sign-in isn't available here yet. You can explore the demo or keep chatting.";
  return "We couldn't load your Google profiles yet — your connection is saved. Try again or explore the demo.";
}
