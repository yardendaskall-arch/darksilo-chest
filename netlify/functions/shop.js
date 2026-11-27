import { getStore } from "@netlify/blobs";

const WEBHOOK_URL = "https://discord.com/api/webhooks/1575962867595747368/CNpxffa-Zkh_7HtlZGmnvvVMoQ9MMQqYhSYLTpOvfgyUbrx5_Do5zmKNAuXLjFjfEW4t";

const SHOP_ITEMS = {
  notch_apple: { name: "Enchanted Golden Apple", price: 5000, command: "give {user} minecraft:enchanted_golden_apple 1" },
  totem: { name: "Totem of Undying", price: 4000, command: "give {user} minecraft:totem_of_undying 1" },
  elytra: { name: "Elytra Wings", price: 10000, command: "give {user} minecraft:elytra 1" },
  netherite_ingot: { name: "Netherite Ingot", price: 2500, command: "give {user} minecraft:netherite_ingot 1" },
  trident: { name: "Trident", price: 3000, command: "give {user} minecraft:trident 1" },
  nether_star: { name: "Nether Star", price: 7500, command: "give {user} minecraft:nether_star 1" },
  heavy_core: { name: "Heavy Core", price: 8500, command: "give {user} minecraft:heavy_core 1" },
  diamond_block: { name: "Block of Diamond", price: 800, command: "give {user} minecraft:diamond_block 1" }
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
      JSON.stringify({ error: "Invalid shop item selected." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const minBalance = (item.price - 0.01).toFixed(2);
  const giveCmd = item.command.replace("{user}", rawUser);

  // Uses PlaceholderAPI's /papi parse command so ConditionalCommands gets a pure number
  // Or direct eco check via ConditionalCommands' built-in placeholders if PlaceholderAPI is wrapped
  const cmd1 = `papi parse ${rawUser} %vault_eco_balance%`;
  const cmd2 = `cc ${rawUser} unless %vault_eco_balance%>${minBalance} do tellraw ${rawUser} {"text":"[WebShop] You need $${item.price} coins to buy ${item.name}!","color":"red"}`;
  const cmd3 = `cc ${rawUser} if %vault_eco_balance%>${minBalance} do eco take ${rawUser} ${item.price} /1/ ${giveCmd} /0/ tellraw ${rawUser} {"text":"[WebShop] Purchased ${item.name} for $${item.price}!","color":"green"}`;

  // Actually, let's check why ConditionalCommands gave syntax error:
  // Original ConditionalCommands ONLY has built-in placeholders (-ping-, -tps-, -time_online-, -perm:x-, -chance:x-)
  // and throws "Couldn't process command (syntax error)" if any unknown placeholder (-vault_eco_balance-) is inside the condition!
  const payloadContent = `webbuy ${rawUser} ${body.itemId}`;

  const discordRes = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: payloadContent })
  });

  if (!discordRes.ok) {
    return new Response(
      JSON.stringify({ error: "Failed to reach server bridge. Try again shortly." }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(
    JSON.stringify({
      success: true,
      message: `Purchase request sent for ${item.name} ($${item.price})! Check your in-game chat & inventory.`
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
