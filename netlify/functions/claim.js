import { getStore } from "@netlify/blobs";

const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

const OP_REWARDS = [
  {
    id: "notch_apple",
    name: "Enchanted Golden Apple",
    icon: "🍎",
    rarity: "LEGENDARY",
    color: "#ffaa00",
    command: "give {user} minecraft:enchanted_golden_apple 1"
  },
  {
    id: "totem",
    name: "Totem of Undying",
    icon: "🗿",
    rarity: "LEGENDARY",
    color: "#ffaa00",
    command: "give {user} minecraft:totem_of_undying 1"
  },
  {
    id: "netherite_ingot",
    name: "Netherite Ingot",
    icon: "🧱",
    rarity: "EPIC",
    color: "#c084fc",
    command: "give {user} minecraft:netherite_ingot 1"
  },
  {
    id: "elytra",
    name: "Elytra Wings",
    icon: "🪽",
    rarity: "MYTHIC",
    color: "#f43f5e",
    command: "give {user} minecraft:elytra 1"
  },
  {
    id: "trident",
    name: "Trident",
    icon: "🔱",
    rarity: "EPIC",
    color: "#c084fc",
    command: "give {user} minecraft:trident 1"
  },
  {
    id: "nether_star",
    name: "Nether Star",
    icon: "⭐",
    rarity: "MYTHIC",
    color: "#f43f5e",
    command: "give {user} minecraft:nether_star 1"
  },
  {
    id: "heavy_core",
    name: "Heavy Core",
    icon: "🪨",
    rarity: "MYTHIC",
    color: "#f43f5e",
    command: "give {user} minecraft:heavy_core 1"
  },
  {
    id: "diamond_block",
    name: "Block of Diamond",
    icon: "💎",
    rarity: "RARE",
    color: "#38bdf8",
    command: "give {user} minecraft:diamond_block 1"
  }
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

  const isOwner = rawUser.toLowerCase() === "yooden51";
  const store = getStore("daily-chest-claims");
  const now = Date.now();

  if (isOwner && body.resetUser) {
    const targetReset = body.resetUser.trim().toLowerCase();
    if (/^[a-z0-9_]{3,16}$/.test(targetReset)) {
      await store.delete(targetReset);
      return new Response(
        JSON.stringify({ resetDone: true, target: body.resetUser.trim() }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  const userKey = rawUser.toLowerCase();

  if (!isOwner) {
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
  }

  let chosen = OP_REWARDS[Math.floor(Math.random() * OP_REWARDS.length)];
  if (isOwner && body.forceItem) {
    const forced = OP_REWARDS.find((item) => item.id === body.forceItem);
    if (forced) chosen = forced;
  }

  const recipient = (isOwner && body.targetUser && /^[a-zA-Z0-9_]{3,16}$/.test(body.targetUser.trim()))
    ? body.targetUser.trim()
    : rawUser;

  const finalCommand = chosen.command.replace("{user}", recipient);

  const discordRes = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: finalCommand })
  });

  if (!discordRes.ok) {
    return new Response(
      JSON.stringify({ error: `Discord webhook error (${discordRes.status}).` }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!isOwner) {
    await store.set(userKey, now.toString());
  }

  return new Response(
    JSON.stringify({
      allowed: true,
      unlimited: isOwner,
      recipient,
      remainingMs: isOwner ? 0 : COOLDOWN_MS,
      wonItem: {
        id: chosen.id,
        name: chosen.name,
        icon: chosen.icon,
        rarity: chosen.rarity,
        color: chosen.color
      }
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
