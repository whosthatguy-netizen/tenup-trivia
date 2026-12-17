"use strict";

const crypto = require("node:crypto");
const { createClient } = require("@supabase/supabase-js");

const PLAYER_COOKIE = "tenup_player";
const PLAYER_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let supabaseClient;

class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) throw new ApiError("Server database configuration is unavailable.", 503);
  if (!supabaseClient) {
    supabaseClient = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
      global: { headers: { "x-application-name": "tenup" } },
    });
  }
  return supabaseClient;
}

function secret() {
  const value = process.env.TENUP_PLAYER_COOKIE_SECRET;
  if (!value || value.length < 32) throw new ApiError("Player session signing is not configured.", 503);
  return value;
}

function signature(value) {
  return crypto.createHmac("sha256", secret()).update(value).digest("base64url");
}

function equalSignature(expected, received) {
  const left = Buffer.from(expected);
  const right = Buffer.from(received || "");
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => part.trim()).filter(Boolean).map((part) => {
    const separator = part.indexOf("=");
    return separator < 0 ? [part, ""] : [part.slice(0, separator), part.slice(separator + 1)];
  }));
}

function getPlayerId(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  const value = cookies[PLAYER_COOKIE] || "";
  const separator = value.lastIndexOf(".");
  const playerId = separator > 0 ? value.slice(0, separator) : "";
  const receivedSignature = separator > 0 ? value.slice(separator + 1) : "";
  if (UUID_PATTERN.test(playerId) && equalSignature(signature(playerId), receivedSignature)) return playerId;

  const newPlayerId = crypto.randomUUID();
  const secure = process.env.NODE_ENV === "production" || req.headers["x-forwarded-proto"] === "https";
  const cookie = `${PLAYER_COOKIE}=${newPlayerId}.${signature(newPlayerId)}; Path=/; Max-Age=${PLAYER_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
  res.setHeader("Set-Cookie", cookie);
  return newPlayerId;
}

// True when the request already carried a validly signed tenup_player cookie. A visitor without one
// has just been given a brand-new random player id by getPlayerId, so they cannot own any saved rows.
function hasValidPlayerCookie(req) {
  const cookies = parseCookies(req.headers.cookie);
  const value = cookies[PLAYER_COOKIE] || "";
  const separator = value.lastIndexOf(".");
  const playerId = separator > 0 ? value.slice(0, separator) : "";
  const receivedSignature = separator > 0 ? value.slice(separator + 1) : "";
  return UUID_PATTERN.test(playerId) && equalSignature(signature(playerId), receivedSignature);
}

function setApiHeaders(res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
}

function sendJson(res, status, body) {
  setApiHeaders(res);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function requestUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const protocol = req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
  return new URL(req.url || "/", `${protocol}://${host}`);
}

function verifySameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers["x-forwarded-host"] || req.headers.host);
  } catch {
    return false;
  }
}

function ipSubject(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const address = (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "") || req.socket?.remoteAddress || "unknown";
  return `ip:${crypto.createHmac("sha256", secret()).update(address).digest("hex")}`;
}

async function rateLimit(supabase, subject, action, limit, windowSeconds) {
  const { error } = await supabase.rpc("tenup_rate_limit", {
    p_subject: subject,
    p_action: action,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    if (error.message?.includes("rate_limited")) throw new ApiError("Too many requests. Please wait a moment and try again.", 429);
    throw error;
  }
}

function getPublicError(error) {
  if (error instanceof ApiError) return { status: error.status, message: error.message };
  const message = String(error?.message || "");
  if (message.includes("rate_limited")) return { status: 429, message: "Too many requests. Please wait a moment and try again." };
  if (message.includes("daily_challenge_unavailable")) return { status: 503, message: "Today’s challenge is temporarily unavailable. Please try again shortly." };
  if (message.includes("no_verified_questions_for_filter")) return { status: 422, message: "There aren’t enough verified questions for that practice selection yet." };
  if (message.includes("not_found") || message.includes("not_in_challenge") || message.includes("not_in_practice")) return { status: 404, message: "That game or question is no longer available." };
  if (message.includes("already_locked") || message.includes("completed")) return { status: 409, message: "That answer is already locked." };
  if (message.includes("invalid_")) return { status: 400, message: "The request could not be accepted." };
  return { status: 500, message: "TenUp couldn’t complete that request. Please try again." };
}

function reportError(context, error) {
  console.error(`[tenup] ${context}`, error?.message || error);
}

async function parseJsonBody(req) {
  const contentType = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") throw new ApiError("A JSON request body is required.", 415);
  const declaredLength = Number(req.headers["content-length"] || 0);
  if (declaredLength > 8192) throw new ApiError("Request body is too large.", 413);
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 8192) throw new ApiError("Request body is too large.", 413);
    chunks.push(chunk);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid_body");
    return parsed;
  } catch {
    throw new ApiError("The request body is invalid.", 400);
  }
}

function isUuid(value) {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function currentNewYorkDate() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function addIsoDays(date, count) {
  const result = new Date(`${date}T12:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + count);
  return result.toISOString().slice(0, 10);
}

function safeSecretMatch(expected, supplied) {
  if (typeof expected !== "string" || typeof supplied !== "string") return false;
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return expectedBuffer.length === suppliedBuffer.length && crypto.timingSafeEqual(expectedBuffer, suppliedBuffer);
}

module.exports = {
  ApiError,
  addIsoDays,
  currentNewYorkDate,
  getPlayerId,
  getPublicError,
  getSupabase,
  hasValidPlayerCookie,
  ipSubject,
  isUuid,
  parseJsonBody,
  rateLimit,
  reportError,
  requestUrl,
  safeSecretMatch,
  sendJson,
  setApiHeaders,
  verifySameOrigin,
};
