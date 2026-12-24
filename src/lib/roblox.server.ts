// Roblox's public lookups. They need no key; every call can fail, and callers treat a failure as "not confirmed".
async function roblox(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, { ...init, headers: { Accept: "application/json", ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(8000) });
  if (!response.ok && response.status !== 400 && response.status !== 404) throw new Error(`Roblox answered ${response.status}`);
  return response;
}

export async function resolveRobloxUser(username: string): Promise<{ id: number; name: string } | null> {
  const response = await roblox("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: true }),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { data?: { id?: unknown; name?: unknown }[] };
  const user = body.data?.[0];
  return user && typeof user.id === "number" && typeof user.name === "string" ? { id: user.id, name: user.name } : null;
}

/** True only when Roblox itself says the account owns the gamepass. */
export async function ownsGamepass(userId: number, gamepassId: number): Promise<boolean> {
  const response = await roblox(`https://inventory.roblox.com/v1/users/${userId}/items/GamePass/${gamepassId}/is-owned`);
  if (!response.ok) throw new Error(`Roblox answered ${response.status}`);
  return (await response.text()).trim() === "true";
}

export async function gamepassInfo(gamepassId: number): Promise<{ name: string; priceRobux: number | null; forSale: boolean } | null> {
  const response = await roblox(`https://apis.roblox.com/game-passes/v1/game-passes/${gamepassId}/product-info`);
  if (!response.ok) return null;
  const body = (await response.json()) as { Name?: unknown; PriceInRobux?: unknown; IsForSale?: unknown };
  if (typeof body.Name !== "string") return null;
  return { name: body.Name, priceRobux: typeof body.PriceInRobux === "number" ? body.PriceInRobux : null, forSale: body.IsForSale === true };
}
