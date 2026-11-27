import { getStore } from "@netlify/blobs";

const WEBHOOK_URL = "https://discord.com/api/webhooks/1575962867595747368/CNpxffa-Zkh_7HtlZGmnvvVMoQ9MMQqYhSYLTpOvfgyUbrx5_Do5zmKNAuXLjFjfEW4t";

const SHOP_ITEMS = [
  { id: "notch_apple", name: "Enchanted Golden Apple", price: 5000, item: "minecraft:enchanted_golden_apple" },
  { id: "totem", name: "Totem of Undying", price: 8000, item: "minecraft:totem_of_undying" },
  { id: "netherite_ingot", name: "Netherite Ingot", price: 4500, item: "minecraft:netherite_ingot" },
  { id: "elytra", name: "Elytra Wings", price: 15000, item: "minecraft:elytra" },
  { id: "trident", name: "Trident", price: 4000, item: "minecraft:trident" },
  { id: "nether_star", name: "Nether Star", price: 12000, item: "minecraft:nether_star" },
  { id: "heavy_core", name: "Heavy Core", price: 14000, item: "minecraft:heavy_core" },
  { id: "diamond_block", name: "Block of Diamond", price: 1500, item: "minecraft:diamond_block" }
];

async function sendDiscordCommand(content) {
  return fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content })
  });
}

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

  const chosen = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!chosen) {
    return new Response(
      JSON.stringify({ error: "Selected shop item was not found." }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }

  const threshold = (chosen.price - 0.01).toFixed(2);
  const errorMsg = JSON.stringify({
    text: `[WebShop] You need $${chosen.price} coins to buy ${chosen.name}!`,
    color: "red"
  });
  const successMsg = JSON.stringify({
    text: `[WebShop] Purchased ${chosen.name} for $${chosen.price}!`,
    color: "green"
  });

  // Command 1: Warn if player has less than price (uses >price-0.01 to handle decimal balances)
  const cmd1 = `cc ${rawUser} unless -vault_eco_balance->${threshold} do tellraw ${rawUser} ${errorMsg}`;

  // Command 2: First command directly after do, /1/ tick delay before give & message
  const cmd2 = `cc ${rawUser} if -vault_eco_balance->${threshold} do eco take ${rawUser} ${chosen.price} /1/ give ${rawUser} ${chosen.item} 1 /0/ tellraw ${rawUser} ${successMsg}`;

  const res1 = await sendDiscordCommand(cmd1);
  if (!res1.ok) {
    return new Response(
      JSON.stringify({ error: "Failed to contact server bridge. Try again shortly." }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  const res2 = await sendDiscordCommand(cmd2);
  if (!res2.ok) {
    return new Response(
      JSON.stringify({ error: "Failed to send purchase command. Try again shortly." }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(
    JSON.stringify({
      ok: true,
      itemName: chosen.name,
      price: chosen.price
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
