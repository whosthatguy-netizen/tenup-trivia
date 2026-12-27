"use strict";

const {
  ApiError,
  getPlayerId,
  getPublicError,
  getSupabase,
  hasValidPlayerCookie,
  currentNewYorkDate,
  ipSubject,
  isUuid,
  parseJsonBody,
  rateLimit,
  reportError,
  requestUrl,
  sendJson,
  verifySameOrigin,
} = require("./_lib/server");
const { balancedOptionOrders } = require("./_lib/option-order");


// Attach a balanced display order to each question. Reads only id + correct_index with the
// server's service role; the correct index itself is never copied into the response.
// Correct indexes per question set, cached like the shared challenge so warm instances do not
// re-read them on every request. Never sent to the browser.
const CORRECT_INDEX_TTL_MS = 10 * 60 * 1000;
const correctIndexCache = new Map();
async function correctIndexesFor(supabase, ids) {
  const key = ids.join(",");
  const now = Date.now();
  const cached = correctIndexCache.get(key);
  if (cached && cached.expiresAt > now) return cached.value;
  const { data, error } = await supabase.from("tenup_questions").select("id, correct_index").in("id", ids);
  if (error || !Array.isArray(data)) return null;
  const value = new Map(data.map((row) => [row.id, row.correct_index]));
  for (const [k, entry] of correctIndexCache) if (entry.expiresAt <= now) correctIndexCache.delete(k);
  if (correctIndexCache.size > 200) correctIndexCache.clear();
  correctIndexCache.set(key, { value, expiresAt: now + CORRECT_INDEX_TTL_MS });
  return value;
}

async function withOptionOrders(supabase, container, seedPrefix) {
  const questions = container?.questions;
  if (!Array.isArray(questions) || !questions.length) return container;
  try {
    const ids = questions.map((question) => question.id);
    const correctById = await correctIndexesFor(supabase, ids);
    if (!correctById) return container;
    const seed = `${seedPrefix}:${container.date || ""}:${container.id || ""}:${ids.join(",")}`;
    const orders = balancedOptionOrders(questions, correctById, seed);
    if (!orders) return container;
    return { ...container, questions: questions.map((question, index) => ({ ...question, optionOrder: orders[index] })) };
  } catch {
    return container;
  }
}

async function snapshotWithOptionOrders(supabase, snapshot) {
  if (!snapshot || typeof snapshot !== "object") return snapshot;
  const [dailyChallenge, practiceState] = await Promise.all([
    snapshot.dailyChallenge ? withOptionOrders(supabase, snapshot.dailyChallenge, "daily") : snapshot.dailyChallenge,
    snapshot.practiceState ? withOptionOrders(supabase, snapshot.practiceState, "practice") : snapshot.practiceState,
  ]);
  return { ...snapshot, dailyChallenge, practiceState };
}

function unwrap(result, context) {
  if (result.error) {
    const error = new Error(result.error.message || context);
    error.code = result.error.code;
    throw error;
  }
  return result.data;
}

// Short-lived in-memory caches for data shared by every player. Each warm serverless instance keeps
// its own copy; entries expire quickly so changes (and the daily rollover) show up within a minute.
const CHALLENGE_TTL_MS = 60 * 1000;
const RANKINGS_TTL_MS = 30 * 1000;
const challengeCache = new Map();
const rankingsCache = new Map();

function utcDate() {
  return new Date().toISOString().slice(0, 10);
}

async function getDailyChallenge(supabase, challengeId = null) {
  // "Today's" challenge changes at rollover, so its key includes both the New York and UTC dates:
  // whichever clock the database uses, the key changes at the boundary and yesterday is never reused.
  const key = challengeId ? "id:" + challengeId : "today:" + currentNewYorkDate() + ":" + utcDate();
  const now = Date.now();
  const cached = challengeCache.get(key);
  if (cached && cached.expiresAt > now) return cached.value;
  const value = unwrap(await supabase.rpc("tenup_get_daily_challenge", { p_challenge_id: challengeId }), "daily_challenge_failed");
  // Never cache a missing challenge (e.g. briefly unavailable around rollover).
  if (value) {
    for (const [k, entry] of challengeCache) if (entry.expiresAt <= now) challengeCache.delete(k);
    challengeCache.set(key, { value, expiresAt: now + CHALLENGE_TTL_MS });
  } else {
    challengeCache.delete(key);
  }
  return value;
}

async function loadSharedRankings(supabase, challengeId) {
  const now = Date.now();
  const cached = rankingsCache.get(challengeId);
  if (cached && cached.expiresAt > now) return cached.value;
  const { data, count, error } = await supabase
    .from("tenup_daily_attempts")
    .select("player_id, score, completed_at, elapsed_seconds", { count: "exact" })
    .eq("challenge_id", challengeId)
    .eq("status", "completed")
    .order("score", { ascending: false })
    .order("elapsed_seconds", { ascending: true, nullsFirst: false })
    .order("completed_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(10);
  if (error) throw error;
  const ids = (data || []).map(row => row.player_id);
  const profiles = ids.length ? unwrap(await supabase.from("tenup_player_profiles").select("player_id, display_name").in("player_id", ids), "profiles_failed") : [];
  const names = new Map((profiles || []).map(row => [row.player_id, row.display_name]));
  // Stored without isYou; that flag is computed per request.
  const value = { total: count || 0, rows: (data || []).map(row => ({ playerId: row.player_id, displayName: names.get(row.player_id) || "Daily player", score: row.score, completedAt: row.completed_at, durationSeconds: row.elapsed_seconds == null ? null : Number(row.elapsed_seconds) })) };
  for (const [k, entry] of rankingsCache) if (entry.expiresAt <= now) rankingsCache.delete(k);
  rankingsCache.set(challengeId, { value, expiresAt: now + RANKINGS_TTL_MS });
  return value;
}

function invalidateRankings(challengeId) {
  if (challengeId) rankingsCache.delete(challengeId);
  else rankingsCache.clear();
}

function clearCaches() {
  challengeCache.clear();
  rankingsCache.clear();
}

async function getDailyState(supabase, playerId, challengeId) {
  return unwrap(await supabase.rpc("tenup_get_daily_state", {
    p_player_id: playerId,
    p_challenge_id: challengeId,
  }), "daily_state_failed");
}

async function getPracticeState(supabase, playerId, sessionId) {
  return unwrap(await supabase.rpc("tenup_get_practice_state", {
    p_player_id: playerId,
    p_session_id: sessionId,
  }), "practice_state_failed");
}

async function getResult(supabase, playerId, mode, resultId) {
  if (!isUuid(resultId)) throw new ApiError("A valid completed game is required.", 400);
  if (mode === "daily") {
    const result = unwrap(await supabase.rpc("tenup_get_daily_result", {
      p_player_id: playerId,
      p_attempt_id: resultId,
    }), "daily_result_failed");
    if (!result) throw new ApiError("That completed game could not be found.", 404);
    const challenge = await getDailyChallenge(supabase, result.challengeId);
    return { ...result, questions: challenge?.questions || [] };
  }
  if (mode === "practice") {
    const result = unwrap(await supabase.rpc("tenup_get_practice_result", {
      p_player_id: playerId,
      p_session_id: resultId,
    }), "practice_result_failed");
    if (!result) throw new ApiError("That completed game could not be found.", 404);
    return result;
  }
  throw new ApiError("Choose a valid game type.", 400);
}

async function getPracticeSession(supabase, playerId) {
  const { data, error } = await supabase
    .from("tenup_practice_sessions")
    .select("id")
    .eq("player_id", playerId)
    .is("completed_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function getRankings(supabase, challenge, playerId) {
  if (!challenge?.id) return { total: 0, entries: [] };
  const shared = await loadSharedRankings(supabase, challenge.id);
  return {
    total: shared.total,
    entries: shared.rows.map((entry, index) => ({
      place: index + 1,
      displayName: entry.displayName,
      isYou: entry.playerId === playerId,
      score: entry.score,
      completedAt: entry.completedAt,
      durationSeconds: entry.durationSeconds,
    })),
  };
}

// A brand-new visitor (no valid player cookie) owns no stats, attempts, sessions or profile, so the
// per-player lookups can be skipped and the same empty snapshot returned.
async function getNewVisitorSnapshot(supabase, playerId, includeRankings, challengeId = null) {
  const challenge = await getDailyChallenge(supabase, challengeId);
  const rankings = includeRankings ? await getRankings(supabase, challenge, playerId) : null;
  return { displayName: "", dailyChallenge: challenge, dailyState: null, practiceState: null, stats: { daily: [], practice: [] }, categoryStats: {}, ...(includeRankings ? { rankings } : {}) };
}

async function getSnapshot(supabase, playerId, includeRankings, challengeId = null) {
  const [challenge, stats, practiceSession, profile, categoryStats] = await Promise.all([
    getDailyChallenge(supabase, challengeId),
    supabase.rpc("tenup_get_stats", { p_player_id: playerId }).then((result) => unwrap(result, "stats_failed")),
    getPracticeSession(supabase, playerId),
    supabase.from("tenup_player_profiles").select("display_name").eq("player_id", playerId).maybeSingle().then(result => unwrap(result, "profile_failed")),
    supabase.rpc("tenup_get_category_stats", { p_player_id: playerId }).then((result) => unwrap(result, "category_stats_failed")),
  ]);
  const [dailyState, practiceState, rankings] = await Promise.all([
    challenge ? getDailyState(supabase, playerId, challenge.id) : null,
    practiceSession ? getPracticeState(supabase, playerId, practiceSession.id) : null,
    includeRankings ? getRankings(supabase, challenge, playerId) : null,
  ]);
  return { displayName: profile?.display_name || "", dailyChallenge: challenge, dailyState, practiceState, stats: stats || { daily: [], practice: [] }, categoryStats: categoryStats || {}, ...(includeRankings ? { rankings } : {}) };
}

async function handleGet(req, res, supabase, playerId, newVisitor = false) {
  const url = requestUrl(req);
  const resultId = url.searchParams.get("resultId");
  if (resultId) {
    const mode = url.searchParams.get("mode");
    const result = await getResult(supabase, playerId, mode, resultId);
    return sendJson(res, 200, { result });
  }
  const view = url.searchParams.get("view");
  const challengeId = url.searchParams.get("challenge");
  if (challengeId && !isUuid(challengeId)) throw new ApiError("That challenge link is invalid.", 400);
  const load = newVisitor ? getNewVisitorSnapshot : getSnapshot;
  const snapshot = await load(supabase, playerId, view === "rankings", challengeId || null);
  if (challengeId && !snapshot.dailyChallenge) throw new ApiError("That challenge is no longer available.", 404);
  return sendJson(res, 200, await snapshotWithOptionOrders(supabase, snapshot));
}

async function handlePost(req, res, supabase, playerId) {
  if (!verifySameOrigin(req)) throw new ApiError("Cross-origin requests are not accepted.", 403);
  const body = await parseJsonBody(req);
  const action = body.action;
  const allowedActions = new Set(["start-daily", "start-practice", "answer", "set-display-name"]);
  if (!allowedActions.has(action)) throw new ApiError("Choose a valid game action.", 400);
  await rateLimit(supabase, ipSubject(req), "api-write", 90, 60);

  if (action === "set-display-name") {
    if (typeof body.displayName !== "string") throw new ApiError("Enter a valid display name.", 400);
    const displayName = body.displayName.trim().replace(/ +/g, " ");
    if (displayName && !/^[A-Za-z0-9][A-Za-z0-9 _-]{1,23}$/.test(displayName)) throw new ApiError("Use 2–24 letters, numbers, spaces, underscores or hyphens, starting with a letter or number.", 400);
    if (/^(tenup|admin|administrator|moderator|support|official)([ _-]|$)/i.test(displayName)) throw new ApiError("Please choose a non-staff display name.", 400);
    await rateLimit(supabase, playerId, "profile-name", 10, 3600);
    if (displayName) unwrap(await supabase.from("tenup_player_profiles").upsert({ player_id: playerId, display_name: displayName, updated_at: new Date().toISOString() }, { onConflict: "player_id" }), "profile_save_failed");
    else unwrap(await supabase.from("tenup_player_profiles").delete().eq("player_id", playerId), "profile_reset_failed");
    const challenge = await getDailyChallenge(supabase);
    invalidateRankings(challenge?.id);
    return sendJson(res, 200, { displayName, rankings: await getRankings(supabase, challenge, playerId) });
  }

  if (action === "start-daily") {
    const challengeId = body.challengeId == null ? null : body.challengeId;
    if (challengeId !== null && !isUuid(challengeId)) throw new ApiError("That challenge link is invalid.", 400);
    const challenge = await getDailyChallenge(supabase, challengeId);
    if (!challenge?.id) throw new ApiError(challengeId ? "That challenge is no longer available." : "Today’s challenge is temporarily unavailable. Please try again shortly.", challengeId ? 404 : 503);
    const dailyState = unwrap(await supabase.rpc("tenup_start_daily_attempt", {
      p_player_id: playerId,
      p_challenge_id: challenge.id,
    }), "daily_start_failed");
    return sendJson(res, 200, { dailyChallenge: await withOptionOrders(supabase, challenge, "daily"), dailyState });
  }

  if (action === "start-practice") {
    const category = body.category == null ? null : body.category;
    const difficulty = body.difficulty == null ? null : body.difficulty;
    if (category !== null && !["geography", "movies", "music", "sports", "history", "science", "food", "pop", "general", "wildcard"].includes(category)) {
      throw new ApiError("Choose a valid practice category.", 400);
    }
    if (difficulty !== null && !["easy", "medium", "hard", "expert"].includes(difficulty)) {
      throw new ApiError("Choose a valid practice difficulty.", 400);
    }
    const practiceState = unwrap(await supabase.rpc("tenup_start_practice_session", {
      p_player_id: playerId,
      p_category: category,
      p_difficulty: difficulty,
    }), "practice_start_failed");
    return sendJson(res, 200, { practiceState: await withOptionOrders(supabase, practiceState, "practice") });
  }

  const mode = body.mode;
  const sessionId = body.sessionId;
  const questionId = body.questionId;
  const choiceIndex = body.choiceIndex;
  if (!isUuid(sessionId) || !["daily", "practice"].includes(mode)) throw new ApiError("A valid game is required.", 400);
  if (typeof questionId !== "string" || !/^[a-z0-9-]{3,100}$/i.test(questionId)) throw new ApiError("A valid question is required.", 400);
  if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex > 3) throw new ApiError("Choose one of the available answers.", 400);

  const procedure = mode === "daily" ? "tenup_submit_daily_answer" : "tenup_submit_practice_answer";
  const answerArgs = mode === "daily"
    ? { p_player_id: playerId, p_attempt_id: sessionId, p_question_id: questionId, p_choice_index: choiceIndex }
    : { p_player_id: playerId, p_session_id: sessionId, p_question_id: questionId, p_choice_index: choiceIndex };
  const answer = unwrap(await supabase.rpc(procedure, answerArgs), "answer_submit_failed");
  if (answer?.completed) {
    const result = await getResult(supabase, playerId, mode, sessionId);
    if (mode === "daily") invalidateRankings(result?.challengeId);
    return sendJson(res, 200, { answer, result });
  }
  return sendJson(res, 200, { answer });
}

module.exports = async function gameApi(req, res) {
  try {
    const supabase = getSupabase();
    const newVisitor = !hasValidPlayerCookie(req);
    const playerId = getPlayerId(req, res);
    await rateLimit(supabase, ipSubject(req), "api-read", 180, 60);
    if (req.method === "GET") return await handleGet(req, res, supabase, playerId, newVisitor);
    if (req.method === "POST") return await handlePost(req, res, supabase, playerId);
    res.setHeader("Allow", "GET, POST");
    return sendJson(res, 405, { error: "Method not allowed." });
  } catch (error) {
    reportError("game API", error);
    const { status, message } = getPublicError(error);
    return sendJson(res, status, { error: message });
  }
};

module.exports.clearCaches = () => { clearCaches(); correctIndexCache.clear(); };
