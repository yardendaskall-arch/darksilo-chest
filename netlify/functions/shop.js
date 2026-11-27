const WEBHOOK_URL = "https://discord.com/api/webhooks/1575962867595747368/CNpxffa-Zkh_7HtlZGmnvvVMoQ9MMQqYhSYLTpOvfgyUbrx5_Do5zmKNAuXLjFjfEW4t";

const SHOP_ITEMS = {
  diamond_block: { name: "Block of Diamond", price: 800 },
  netherite_ingot: { name: "Netherite Ingot", price: 2500 },
  trident: { name: "Trident", price: 3000 },
  totem: { name: "Totem of Undying", price: 4000 },
  notch_apple: { name: "Enchanted Golden Apple", price: 5000 },
  nether_star: { name: "Nether Star", price: 7500 },
  heavy_core: { name: "Heavy Core", price: 8500 },
  elytra: { name: "Elytra Wings", price: 10000 }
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

  const finalCommand = `execute as ${rawUser} run buy_${body.itemId}`;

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

  return new Response(
    JSON.stringify({
      ok: true,
      itemName: item.name,
      price: item.price
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
