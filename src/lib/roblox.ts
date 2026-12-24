/** Reads the gamepass number out of a Roblox gamepass link (or a bare number). Null when it isn't one. */
export function parseGamepassId(link: string): number | null {
  const text = link.trim();
  const match = /^\d{1,15}$/.test(text)
    ? [text, text]
    : /^(?:https?:\/\/)?(?:www\.|web\.)?roblox\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?game-pass\/(\d{1,15})(?:[/?#].*)?$/i.exec(text);
  const id = Number(match?.[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** The Roblox page where a gamepass is bought. Always built from the number, never from typed text. */
export function gamepassLink(id: number): string {
  return `https://www.roblox.com/game-pass/${id}`;
}

/** Roblox usernames are 3–20 letters, digits or underscores. */
export function isRobloxUsername(name: string): boolean {
  return /^[A-Za-z0-9_]{3,20}$/.test(name);
}

/** An order is paid only when Roblox confirms every one of its gamepasses is owned by the buyer. */
export function allGamepassesOwned(items: { owned: boolean }[]): boolean {
  return items.length > 0 && items.every((i) => i.owned);
}
