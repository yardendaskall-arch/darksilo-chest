import { getStore } from "@netlify/blobs";

const WEBHOOK_URL = "https://discord.com/api/webhooks/1575962867595747368/CNpxffa-Zkh_7HtlZGmnvvVMoQ9MMQqYhSYLTpOvfgyUbrx5_Do5zmKNAuXLjFjfEW4t";

const SHOP_ITEMS = {
  notch_apple: {
    name: "Enchanted Golden Apple",
    price: 5000,
    item: "minecraft:enchanted_golden_apple"
  },
  totem: {
    name: "Totem of Undying",
    price: 4500,
    item: "minecraft:totem_of_undying"
  },
  netherite_ingot: {
    name: "Netherite Ingot",
    price: 3500,
    item: "minecraft:netherite_ingot"
  },
  elytra: {
    name: "Elytra Wings",
    price: 10000,
    item: "minecraft:elytra"
  },
  trident: {
    name: "Trident",
    price: 3000,
    item: "minecraft:trident"
  },
  nether_star: {
    name: "Nether Star",
    price: 8000,
    item: "minecraft:nether_star"
  },
  heavy_core: {
    name: "Heavy Core",
    price: 9000,
    item: "minecraft:heavy_core"
  },
  diamond_block: {
    name: "Block of Diamond",
    price: 1500,
    item: "minecraft:diamond_block"
  }
};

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
  const itemId = (body.itemId || "").trim();

  if (!/^[a-zA-Z0-9_]{3,16}$/.test(rawUser)) {
    return new Response(
      JSON.stringify({ error: "Please enter a valid Minecraft username (3–16 characters)." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const shopItem = SHOP_ITEMS[itemId];
  if (!shopItem) {
    return new Response(
      JSON.stringify({ error: "Invalid shop item selected." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const minBalance = shopItem.price - 1;

  // ConditionalCommands requires /0/ delay prefix and does NOT support PlaceholderAPI by default
  // Using built-in placeholders or PlaceholderAPI via /papi parse if needed
  const failCmd = `cc ${rawUser} unless -vault_eco_balance->${minBalance} do /0/ tellraw ${rawUser} {"text":"[WebShop] You need $${shopItem.price} coins to buy ${shopItem.name}!","color":"red"}`;
  const buyCmd = `cc ${rawUser} if -vault_eco_balance->${minBalance} do /0/ eco take ${rawUser} ${shopItem.price} /0/ give ${rawUser} ${shopItem.item} 1 /0/ tellraw ${rawUser} {"text":"[WebShop] Purchased ${shopItem.name} for $${shopItem.price}!","color":"green"}`;

  const res1 = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: failCmd })
  });

  const res2 = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: buyCmd })
  });

  if (!res1.ok || !res2.ok) {
    return new Response(
      JSON.stringify({ error: "Failed to contact server bridge. Try again shortly." }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(
    JSON.stringify({
      ok: true,
      itemName: shopItem.name,
      price: shopItem.price
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
