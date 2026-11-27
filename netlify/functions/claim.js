import { getStore } from "@netlify/blobs";

const WEBHOOK_URL = "https://discord.com/api/webhooks/1575962867595747368/CNpxffa-Zkh_7HtlZGmnvvVMoQ9MMQqYhSYLTpOvfgyUbrx5_Do5zmKNAuXLjFjfEW4t";
const COOLDOWN_MS = 24 * 60 * 60 * 1000;
const ADMIN_USER = "yooden51";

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
  const userKey = rawUser.toLowerCase();
  const isAdmin = userKey === ADMIN_USER;
  const store = getStore("daily-chest-claims");
  const now = Date.now();

  // Admin reset action for any player's cooldown
  if (body.action === "reset" && isAdmin) {
    const target = (body.targetUser || "").trim().toLowerCase();
    if (!target) {
      return new Response(
        JSON.stringify({ error: "Enter a username to reset." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    await store.delete(target);
    return new Response(
      JSON.stringify({ resetSuccess: true, targetUser: target }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!/^[a-zA-Z0-9_]{3,16}$/.test(rawUser)) {
    return new Response(
      JSON.stringify({ error: "Please enter a valid Minecraft username (3–16 characters)." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!isAdmin) {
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

  // Allow admin to force a specific reward or pick randomly
  let chosen = null;
  if (isAdmin && body.forceItemId && body.forceItemId !== "random") {
    chosen = OP_REWARDS.find((r) => r.id === body.forceItemId) || null;
  }
  if (!chosen) {
    chosen = OP_REWARDS[Math.floor(Math.random() * OP_REWARDS.length)];
  }

  const recipient = isAdmin && body.targetUser && /^[a-zA-Z0-9_]{3,16}$/.test(body.targetUser.trim())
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
      JSON.stringify({ error: "Failed to contact server bridge. Try again shortly." }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!isAdmin) {
    await store.set(userKey, now.toString());
  }

  return new Response(
    JSON.stringify({
      allowed: true,
      isAdmin,
      recipient,
      remainingMs: isAdmin ? 0 : COOLDOWN_MS,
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
