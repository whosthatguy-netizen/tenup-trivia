"use strict";

const {
  addIsoDays,
  currentNewYorkDate,
  getPublicError,
  getSupabase,
  reportError,
  safeSecretMatch,
  sendJson,
} = require("../_lib/server");

module.exports = async function dailyChallengeCron(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  const cronSecret = process.env.CRON_SECRET;
  const authorization = req.headers.authorization || "";
  const suppliedSecret = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!cronSecret || !safeSecretMatch(cronSecret, suppliedSecret)) {
    return sendJson(res, 401, { error: "Unauthorized." });
  }

  try {
    const today = currentNewYorkDate();
    const throughDate = addIsoDays(today, 89);
    const { data, error } = await getSupabase().rpc("tenup_ensure_challenges", {
      p_from_date: today,
      p_through_date: throughDate,
    });
    if (error) throw error;
    return sendJson(res, 200, { created: data || 0, from: today, through: throughDate });
  } catch (error) {
    reportError("daily challenge cron", error);
    const { status, message } = getPublicError(error);
    return sendJson(res, status, { error: message });
  }
};
