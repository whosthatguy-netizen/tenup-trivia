"use strict";

const {
  ApiError,
  getPlayerId,
  getPublicError,
  getSupabase,
  ipSubject,
  isUuid,
  parseJsonBody,
  rateLimit,
  reportError,
  requestUrl,
  sendJson,
  verifySameOrigin,
} = require("./_lib/server");

function unwrap(result, context) {
  if (result.error) {
    const error = new Error(result.error.message || context);
    error.code = result.error.code;
    throw error;
  }
  return result.data;
}

async function getDailyChallenge(supabase, challengeId = null) {
  return unwrap(await supabase.rpc("tenup_get_daily_challenge", { p_challenge_id: challengeId }), "daily_challenge_failed");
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
  const { data, count, error } = await supabase
    .from("tenup_daily_attempts")
    .select("player_id, score, completed_at, elapsed_seconds", { count: "exact" })
    .eq("challenge_id", challenge.id)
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
  return {
    total: count || 0,
    entries: (data || []).map((entry, index) => ({
      place: index + 1,
      displayName: names.get(entry.player_id) || "Daily player",
      isYou: entry.player_id === playerId,
      score: entry.score,
      completedAt: entry.completed_at,
      durationSeconds: entry.elapsed_seconds == null ? null : Number(entry.elapsed_seconds),
    })),
  };
}

async function getSnapshot(supabase, playerId, includeRankings, challengeId = null) {
  const [challenge, stats, practiceSession, categoryStats, profile] = await Promise.all([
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

async function handleGet(req, res, supabase, playerId) {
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
  const snapshot = await getSnapshot(supabase, playerId, view === "rankings", challengeId || null);
  if (challengeId && !snapshot.dailyChallenge) throw new ApiError("That challenge is no longer available.", 404);
  return sendJson(res, 200, snapshot);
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
    return sendJson(res, 200, { dailyChallenge: challenge, dailyState });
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
    return sendJson(res, 200, { practiceState });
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
    return sendJson(res, 200, { answer, result });
  }
  return sendJson(res, 200, { answer });
}

module.exports = async function gameApi(req, res) {
  try {
    const supabase = getSupabase();
    const playerId = getPlayerId(req, res);
    await rateLimit(supabase, ipSubject(req), "api-read", 180, 60);
    if (req.method === "GET") return await handleGet(req, res, supabase, playerId);
    if (req.method === "POST") return await handlePost(req, res, supabase, playerId);
    res.setHeader("Allow", "GET, POST");
    return sendJson(res, 405, { error: "Method not allowed." });
  } catch (error) {
    reportError("game API", error);
    const { status, message } = getPublicError(error);
    return sendJson(res, status, { error: message });
  }
};
