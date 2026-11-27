const WEBHOOK_URL = "https://discord.com/api/webhooks/1575962867595747368/CNpxffa-Zkh_7HtlZGmnvvVMoQ9MMQqYhSYLTpOvfgyUbrx5_Do5zmKNAuXLjFjfEW4t";

const SHOP_ITEMS = {
  notch_apple: {
    name: "Enchanted Golden Apple",
    price: 5000,
    giveCmd: "give {user} minecraft:enchanted_golden_apple 1"
  },
  totem: {
    name: "Totem of Undying",
    price: 4000,
    giveCmd: "give {user} minecraft:totem_of_undying 1"
  },
  netherite_ingot: {
    name: "Netherite Ingot",
    price: 3500,
    giveCmd: "give {user} minecraft:netherite_ingot 1"
  },
  elytra: {
    name: "Elytra Wings",
    price: 10000,
    giveCmd: "give {user} minecraft:elytra 1"
  },
  trident: {
    name: "Trident",
    price: 3000,
    giveCmd: "give {user} minecraft:trident 1"
  },
  nether_star: {
    name: "Nether Star",
    price: 8000,
    giveCmd: "give {user} minecraft:nether_star 1"
  },
  diamond_block: {
    name: "Block of Diamond",
    price: 1500,
    giveCmd: "give {user} minecraft:diamond_block 1"
  },
  xp_bottles: {
    name: "32x Bottle o' Enchanting",
    price: 1000,
    giveCmd: "give {user} minecraft:experience_bottle 32"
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
      JSON.stringify({ error: "Please enter a valid Minecraft username (3–16 characters)." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const item = SHOP_ITEMS[body.itemId];
  if (!item) {
    return new Response(
      JSON.stringify({ error: "Item not found in shop." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Uses ConditionalCommands + PlaceholderAPI (%vault_eco_balance%) to verify balance in-game
  const giveCommand = item.giveCmd.replace("{user}", rawUser);
  const consoleCommand = `cc ${rawUser} if %vault_eco_balance%>=${item.price} do "eco take ${rawUser} ${item.price}" "${giveCommand}" "msg ${rawUser} &a[WebShop] Purchased ${item.name} for $${item.price}!" else "msg ${rawUser} &c[WebShop] You need $${item.price} coins to buy ${item.name}!"`;

  const discordRes = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: consoleCommand })
  });

  if (!discordRes.ok) {
    return new Response(
      JSON.stringify({ error: "Failed to contact server bridge. Try again shortly." }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(
    JSON.stringify({ success: true }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
