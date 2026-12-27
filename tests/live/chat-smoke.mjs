/** Explicit opt-in smoke check: at most three live turns, using synthetic business data only. */
import assert from "node:assert/strict";
const base = new URL(
  process.env.CHAT_SMOKE_BASE_URL || "http://127.0.0.1:3000",
);
const initial = await fetch(new URL("/api/session", base));
assert.equal(
  initial.status,
  200,
  "Start the production server before this check.",
);
const session = await initial.json();
if (!session.availability.chat) {
  console.error(
    "BLOCKED: the selected chat provider is not configured. No model calls made.",
  );
  process.exit(2);
}
const cookie = initial.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie, "Guest session cookie missing");
let context = session.context;
const lengths = [];
async function turn(message) {
  const response = await fetch(new URL("/api/chat", base), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: base.origin,
      Cookie: cookie,
    },
    body: JSON.stringify({ message, requestId: crypto.randomUUID() }),
    signal: AbortSignal.timeout(60000),
  });
  assert.equal(
    response.status,
    200,
    `Chat HTTP ${response.status}; check account quota, model access and safe UI error.`,
  );
  const body = await response.text();
  let text = "",
    done = false;
  for (const frame of body.split(/\r?\n\r?\n/)) {
    const data = frame
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (!data) continue;
    const event = JSON.parse(data);
    assert.notEqual(
      event.type,
      "error",
      `Live inference failed: ${event.code || "unknown"}`,
    );
    if (event.type === "text") text += event.text;
    if (event.type === "context") context = event.context;
    if (event.type === "done") done = true;
  }
  assert.ok(done && text.trim(), "Expected an actual completed text response");
  lengths.push(text.length);
  return text;
}
await turn(
  "This is a synthetic integration check. My business is Test Orchard, a fruit shop. We sell fresh fruit boxes to local families. Our goal is more local enquiries. Please save these five business facts; do not invent anything else or connect Google.",
);
assert.equal(context.businessName, "Test Orchard");
for (const field of ["category", "offer", "audience", "goals"])
  assert.ok(context[field]?.trim(), `Missing ${field}`);
assert.equal(
  context.confirmed,
  false,
  "Model must not confirm on behalf of the customer",
);
const oldVersion = context.version;
await turn(
  'Correction: the business name is "Test Orchard Co". Keep all other facts unchanged.',
);
assert.equal(context.businessName, "Test Orchard Co");
assert.ok(context.version > oldVersion);
const { businessName, category, offer, audience, goals } = context;
const confirmation = await fetch(new URL("/api/business-context", base), {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Origin: base.origin,
    Cookie: cookie,
  },
  body: JSON.stringify({
    context: { businessName, category, offer, audience, goals },
    version: context.version,
    confirmed: true,
  }),
  signal: AbortSignal.timeout(10000),
});
assert.equal(confirmation.status, 200);
assert.equal((await confirmation.json()).context.confirmed, true);
const explanation = await turn(
  "I do not want to connect Google. Briefly explain the difference between Neuclias subscriptions, custom specialist agents, and creative/web development services. Are exact current prices verified?",
);
assert.match(explanation, /Neuclias/i);
assert.match(explanation, /custom|specialist/i);
const restored = await fetch(new URL("/api/session", base), {
  headers: { Cookie: cookie },
  signal: AbortSignal.timeout(10000),
}).then((response) => response.json());
assert.equal(restored.context.confirmed, true);
assert.ok(restored.messages.length >= 6);
console.log(
  JSON.stringify(
    {
      status: "PASS",
      scope:
        "Live synthetic service smoke, not full model-quality or Google acceptance",
      turns: 3,
      responseCharacters: lengths,
      allFiveFields: true,
      explicitConfirmation: true,
      correction: true,
      googleNotRequired: true,
    },
    null,
    2,
  ),
);
