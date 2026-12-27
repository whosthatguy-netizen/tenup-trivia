"use strict";

// Serves the crawlable Daily Ten archive:
//   /archive                  hub listing past games by month
//   /archive/YYYY-MM-DD       one past daily game (questions, options, answers, explanations)
//   /archive-sitemap.xml      sitemap of the hub and every archived day
// Public paths are mapped here by rewrites in vercel.json. Only GET/HEAD; reads only.

const { currentNewYorkDate, getSupabase, reportError, requestUrl } = require("./_lib/server");
const {
  buildArchiveDays,
  isIsoDate,
  renderDayPage,
  renderHubPage,
  renderNotFoundPage,
  renderSitemap,
} = require("./_lib/archive");

const CACHE_TTL_MS = 5 * 60 * 1000;
let cache = null;

function unwrap(result) {
  if (result.error) throw new Error(result.error.message || "archive_query_failed");
  return result.data || [];
}

async function loadArchiveDays(supabase, today) {
  const now = Date.now();
  if (cache && cache.today === today && cache.expiresAt > now) return cache.days;
  const challenges = unwrap(await supabase
    .from("tenup_daily_challenges")
    .select("id, challenge_date, status")
    .eq("status", "published")
    .lt("challenge_date", today)
    .order("challenge_date", { ascending: true })
    .limit(5000));
  const ids = challenges.map((challenge) => challenge.id);
  let links = [];
  let questions = [];
  if (ids.length) {
    links = unwrap(await supabase
      .from("tenup_challenge_questions")
      .select("challenge_id, question_id, slot")
      .in("challenge_id", ids)
      .limit(50000));
    const questionIds = [...new Set(links.map((link) => link.question_id))];
    if (questionIds.length) {
      questions = unwrap(await supabase
        .from("tenup_questions")
        .select("id, category, difficulty, prompt, options, correct_index, explanation, source_url, image_url, image_alt")
        .in("id", questionIds)
        .limit(50000));
    }
  }
  const days = buildArchiveDays({ challenges, links, questions, today });
  cache = { today, days, expiresAt: now + CACHE_TTL_MS };
  return days;
}

function resolveRoute(req) {
  const url = requestUrl(req);
  const view = url.searchParams.get("view");
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (view === "sitemap" || path === "/archive-sitemap.xml") return { kind: "sitemap" };
  const queryDate = url.searchParams.get("date");
  if (queryDate !== null) return { kind: "day", date: queryDate };
  const match = path.match(/^\/archive\/([^/]+)$/);
  if (match) return { kind: "day", date: decodeURIComponent(match[1]) };
  if (path === "/archive" || path === "/api/archive") return { kind: "hub" };
  return { kind: "missing" };
}

function send(req, res, status, contentType, body, cacheControl) {
  res.statusCode = status;
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", cacheControl);
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (status === 404) res.setHeader("X-Robots-Tag", "noindex, follow");
  res.end(req.method === "HEAD" ? undefined : body);
}

const HTML = "text/html; charset=utf-8";
const PAGE_CACHE = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";
const NO_CACHE = "no-store";

module.exports = async function archiveHandler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return send(req, res, 405, "text/plain; charset=utf-8", "Method not allowed.", NO_CACHE);
  }
  const route = resolveRoute(req);
  if (route.kind === "missing" || (route.kind === "day" && !isIsoDate(route.date))) {
    return send(req, res, 404, HTML, renderNotFoundPage(), NO_CACHE);
  }
  try {
    const today = currentNewYorkDate();
    const days = await loadArchiveDays(getSupabase(), today);
    if (route.kind === "sitemap") {
      return send(req, res, 200, "application/xml; charset=utf-8", renderSitemap(days), PAGE_CACHE);
    }
    if (route.kind === "hub") {
      return send(req, res, 200, HTML, renderHubPage(days), PAGE_CACHE);
    }
    // Past games only: today and future dates are never served, even if they exist.
    const day = route.date < today ? days.find((entry) => entry.date === route.date) : null;
    if (!day) return send(req, res, 404, HTML, renderNotFoundPage(), NO_CACHE);
    return send(req, res, 200, HTML, renderDayPage(day, days), PAGE_CACHE);
  } catch (error) {
    reportError("archive", error);
    return send(req, res, 503, HTML, renderNotFoundPage(), NO_CACHE);
  }
};

module.exports.clearCache = () => { cache = null; };
module.exports.resolveRoute = resolveRoute;
