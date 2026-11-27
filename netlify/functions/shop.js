import { getStore } from "@netlify/blobs";

const WEBHOOK_URL = "https://discord.com/api/webhooks/1575962867595747368/CNpxffa-Zkh_7HtlZGmnvvVMoQ9MMQqYhSYLTpOvfgyUbrx5_Do5zmKNAuXLjFjfEW4t";

const SHOP_ITEMS = {
  notch_apple: {
    name: "Enchanted Golden Apple",
    price: 5000,
    giveCmd: "give {user} minecraft:enchanted_golden_apple 1"
  },
  totem: {
    name: "Totem of Undying",
    price: 3500,
    giveCmd: "give {user} minecraft:totem_of_undying 1"
  },
  netherite_ingot: {
    name: "Netherite Ingot",
    price: 4000,
    giveCmd: "give {user} minecraft:netherite_ingot 1"
  },
  elytra: {
    name: "Elytra Wings",
    price: 15000,
    giveCmd: "give {user} minecraft:elytra 1"
  },
  trident: {
    name: "Trident",
    price: 6000,
    giveCmd: "give {user} minecraft:trident 1"
  },
  nether_star: {
    name: "Nether Star",
    price: 10000,
    giveCmd: "give {user} minecraft:nether_star 1"
  },
  heavy_core: {
    name: "Heavy Core",
    price: 12000,
    giveCmd: "give {user} minecraft:heavy_core 1"
  },
  diamond_block: {
    name: "Block of Diamond",
    price: 1500,
    giveCmd: "give {user} minecraft:diamond_block 1"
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
  if (!/^[a-zA-Z0-9_]{3,16}$/.test(rawUser)) {
    return new Response(
      JSON.stringify({ error: "Please enter a valid Minecraft username (3-16 characters)." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const item = SHOP_ITEMS[body.itemId];
  if (!item) {
    return new Response(
      JSON.stringify({ error: "Invalid shop item selected." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Short 3-second anti-spam lock per user
  const store = getStore("web-shop-locks");
  const lockKey = rawUser.toLowerCase();
  const lastBuy = await store.get(lockKey);
  if (lastBuy && Date.now() - parseInt(lastBuy, 10) < 3000) {
    return new Response(
      JSON.stringify({ error: "Please wait 3 seconds between purchases." }),
      { status: 429, headers: { "Content-Type": "application/json" } }
    );
  }
  await store.set(lockKey, Date.now().toString());

  const minBalance = item.price - 1;
  const giveCommand = item.giveCmd.replace("{user}", rawUser);

  // ConditionalCommands uses -placeholder- (hyphens, NOT %) and comma-separated commands after do
  const commands = [
    `cc ${rawUser} unless -vault_eco_balance->${minBalance} do tellraw ${rawUser} {"text":"[WebShop] You need $${item.price} coins to buy ${item.name}!","color":"red"}`,
    `cc ${rawUser} if -vault_eco_balance->${minBalance} do ${giveCommand},eco take ${rawUser} ${item.price},tellraw ${rawUser} {"text":"[WebShop] Purchased ${item.name} for $${item.price}!","color":"green"}`
  ];

  for (const cmd of commands) {
    const res = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: cmd })
    });

    if (!res.ok) {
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
