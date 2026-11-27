import { getStore } from "@netlify/blobs";

const WEBHOOK_URL = "https://discord.com/api/webhooks/1575962867595747368/CNpxffa-Zkh_7HtlZGmnvvVMoQ9MMQqYhSYLTpOvfgyUbrx5_Do5zmKNAuXLjFjfEW4t";

const SHOP_ITEMS = [
  {
    id: "notch_apple",
    name: "Enchanted Golden Apple",
    icon: "🍎",
    price: 5000,
    rarity: "LEGENDARY",
    color: "#ffaa00",
    giveCmd: "give {user} minecraft:enchanted_golden_apple 1"
  },
  {
    id: "totem",
    name: "Totem of Undying",
    icon: "🗿",
    price: 4500,
    rarity: "LEGENDARY",
    color: "#ffaa00",
    giveCmd: "give {user} minecraft:totem_of_undying 1"
  },
  {
    id: "netherite_ingot",
    name: "Netherite Ingot",
    icon: "🧱",
    price: 3500,
    rarity: "EPIC",
    color: "#c084fc",
    giveCmd: "give {user} minecraft:netherite_ingot 1"
  },
  {
    id: "elytra",
    name: "Elytra Wings",
    icon: "🪽",
    price: 12000,
    rarity: "MYTHIC",
    color: "#f43f5e",
    giveCmd: "give {user} minecraft:elytra 1"
  },
  {
    id: "trident",
    name: "Trident",
    icon: "🔱",
    price: 4000,
    rarity: "EPIC",
    color: "#c084fc",
    giveCmd: "give {user} minecraft:trident 1"
  },
  {
    id: "nether_star",
    name: "Nether Star",
    icon: "⭐",
    price: 8000,
    rarity: "MYTHIC",
    color: "#f43f5e",
    giveCmd: "give {user} minecraft:nether_star 1"
  },
  {
    id: "heavy_core",
    name: "Heavy Core",
    icon: "🪨",
    price: 10000,
    rarity: "MYTHIC",
    color: "#f43f5e",
    giveCmd: "give {user} minecraft:heavy_core 1"
  },
  {
    id: "diamond_block",
    name: "Block of Diamond",
    icon: "💎",
    price: 1500,
    rarity: "RARE",
    color: "#38bdf8",
    giveCmd: "give {user} minecraft:diamond_block 1"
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

  const item = SHOP_ITEMS.find((i) => i.id === body.itemId);
  if (!item) {
    return new Response(
      JSON.stringify({ error: "Invalid shop item selected." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const giveCommand = item.giveCmd.replace("{user}", rawUser);
  const priceMinusOne = item.price - 1;

  // ConditionalCommands grammar:
  // /cc <player> if <condition> do <command>
  // Supports only >, =, < (no >=), no spaces in condition, single command after do
  const successCmd = `cc ${rawUser} if %vault_eco_balance%>${priceMinusOne} do eco take ${rawUser} ${item.price}`;
  const deliverCmd = `cc ${rawUser} if %vault_eco_balance%>${priceMinusOne} do ${giveCommand}`;
  const notifySuccess = `cc ${rawUser} if %vault_eco_balance%>${priceMinusOne} do tellraw ${rawUser} {"text":"[WebShop] Purchased ${item.name} for $${item.price}!","color":"green"}`;
  const notifyFail = `cc ${rawUser} unless %vault_eco_balance%>${priceMinusOne} do tellraw ${rawUser} {"text":"[WebShop] You need $${item.price} coins to buy ${item.name}!","color":"red"}`;

  // Order matters: check & notify fail first, notify success, give item, then deduct coins
  const commands = [notifyFail, notifySuccess, deliverCmd, successCmd];

  for (const cmd of commands) {
    const discordRes = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: cmd })
    });

    if (!discordRes.ok) {
      return new Response(
        JSON.stringify({ error: "Failed to contact server bridge. Try again shortly." }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      itemName: item.name,
      price: item.price
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
