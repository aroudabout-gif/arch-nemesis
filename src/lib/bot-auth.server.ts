import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** A signed bot request is rejected when its timestamp is further than this from the server clock. */
export const MAX_SKEW_SECONDS = 300;
/** The bot counts as online while its last heartbeat is younger than this. */
export const BOT_ONLINE_WINDOW_MS = 90_000;

const encoder = new TextEncoder();

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
}

/**
 * HMAC-SHA256 over "timestamp\nnonce\nMETHOD\npath\nsha256(body)", hex encoded.
 * discord-bot/bot/signing.py computes the same value; keep the two in step.
 */
export async function signBotRequest(secret: string, timestamp: string, nonce: string, method: string, path: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const message = [timestamp, nonce, method.toUpperCase(), path, await sha256Hex(body)].join("\n");
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type SignatureCheck = "ok" | "malformed" | "stale" | "bad_signature";

/** Checks the header shape, the timestamp window and the signature. Replay protection is separate (the nonce store). */
export async function checkBotSignature(input: {
  secret: string;
  timestamp: string | null;
  nonce: string | null;
  signature: string | null;
  method: string;
  path: string;
  body: string;
  nowSeconds: number;
}): Promise<SignatureCheck> {
  const { timestamp, nonce, signature } = input;
  if (!timestamp || !nonce || !signature) return "malformed";
  if (!/^\d{9,11}$/.test(timestamp) || !/^[A-Za-z0-9_-]{16,64}$/.test(nonce) || !/^[0-9a-f]{64}$/.test(signature)) return "malformed";
  if (Math.abs(input.nowSeconds - Number(timestamp)) > MAX_SKEW_SECONDS) return "stale";
  const expected = await signBotRequest(input.secret, timestamp, nonce, input.method, input.path, input.body);
  return sameText(expected, signature) ? "ok" : "bad_signature";
}

function refuse(status: number, error: string): Response {
  return Response.json({ ok: false, error }, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Verifies a request from the bot service: shared-secret signature, timestamp window, then a one-time nonce.
 * Returns the raw body on success, or the response to send back.
 */
export async function authenticateBot(request: Request): Promise<{ ok: true; body: string } | { ok: false; response: Response }> {
  const secret = process.env["BOT_SHARED_SECRET"];
  if (!secret || secret.length < 32) return { ok: false, response: refuse(503, "bot_secret_not_configured") };
  const url = new URL(request.url);
  const body = await request.text();
  const nonce = request.headers.get("x-an-nonce");
  const check = await checkBotSignature({
    secret,
    timestamp: request.headers.get("x-an-timestamp"),
    nonce,
    signature: request.headers.get("x-an-signature"),
    method: request.method,
    path: url.pathname + url.search,
    body,
    nowSeconds: Math.floor(Date.now() / 1000),
  });
  if (check === "malformed") return { ok: false, response: refuse(400, "missing_or_malformed_signature_headers") };
  if (check === "stale") return { ok: false, response: refuse(401, "timestamp_outside_window") };
  if (check !== "ok" || !nonce) return { ok: false, response: refuse(401, "bad_signature") };

  const { error } = await supabaseAdmin.from("bot_request_nonces").insert({ nonce });
  if (error) {
    if (error.code === "23505") return { ok: false, response: refuse(409, "replayed_request") };
    console.error("bot nonce not stored", error.message);
    return { ok: false, response: refuse(500, "nonce_store_unavailable") };
  }
  return { ok: true, body };
}

/** Nonces only matter inside the timestamp window; older ones are removed. */
export async function pruneNonces() {
  const cutoff = new Date(Date.now() - 2 * MAX_SKEW_SECONDS * 1000).toISOString();
  await supabaseAdmin.from("bot_request_nonces").delete().lt("created_at", cutoff);
}

export function parseJson(body: string): unknown {
  if (body === "") return {};
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

export function botJson(data: Record<string, unknown>, status = 200): Response {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** True while the separate bot service is reporting in. The website then leaves posting to it. */
export function botIsOnline(lastHeartbeatAt: string | null, now = Date.now()): boolean {
  return lastHeartbeatAt !== null && now - new Date(lastHeartbeatAt).getTime() < BOT_ONLINE_WINDOW_MS;
}
