import { getStore } from "@netlify/blobs";

const WEBHOOK_URL = "https://discord.com";
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

const OP_COMMANDS = [
  "loot give {user} loot minecraft:chests/end_city_treasure",
  "loot give {user} loot minecraft:chests/ancient_city",
  "loot give {user} loot minecraft:chests/bastion_treasure",
  "give {user} minecraft:enchanted_golden_apple 3",
  "give {user} minecraft:totem_of_undying 1"
];

export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request" }), { status: 400 });
  }

  const rawUser = (body.username || "").trim();
  if (!/^[a-zA-Z0-9_]{3,16}$/.test(rawUser)) {
    return new Response(
      JSON.stringify({ error: "Please enter a valid Minecraft username (3–16 characters)." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const userKey = rawUser.toLowerCase();
  const store = getStore("daily-chest-claims");
  const now = Date.now();

  const lastClaimStr = await store.get(userKey);
  if (lastClaimStr) {
    const lastClaim = parseInt(lastClaimStr, 10);
    const elapsed = now - lastClaim;
    if (elapsed < COOLDOWN_MS) {
      return new Response(
        JSON.stringify({
          allowed: false,
          remainingMs: COOLDOWN_MS - elapsed
        }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  const randomTemplate = OP_COMMANDS[Math.floor(Math.random() * OP_COMMANDS.length)];
  const finalCommand = randomTemplate.replace("{user}", rawUser);

  const discordRes = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: finalCommand })
  });

  if (!discordRes.ok) {
    return new Response(
      JSON.stringify({ error: "Failed to contact server bridge. Try again shortly." }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  await store.set(userKey, now.toString());

  return new Response(
    JSON.stringify({
      allowed: true,
      remainingMs: COOLDOWN_MS
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
