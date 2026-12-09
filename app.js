"use strict";

const CATEGORIES = [
  { id: "geography", name: "Geography", color: "#63b9ff", icon: "<path d=\"M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z\"/><circle cx=\"12\" cy=\"9\" r=\"2.3\"/><path d=\"M8.2 15.4h7.6\"/>" },
  { id: "movies", name: "Movies & TV", color: "#f49bff", icon: "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"m10 9 5 3-5 3zM7 5l2 3m4-3 2 3m3-3 2 3\"/>" },
  { id: "music", name: "Music", color: "#ff85b5", icon: "<path d=\"M9 18V5l12-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/>" },
  { id: "sports", name: "Sports", color: "#ff9b63", icon: "<path d=\"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z\"/><path d=\"m12 3 3 5-3 4-3-4 3-5Zm-3 5-5 1m11-1 5 1m-11 3-3 6m6-6 3 6m-6-6h6\"/>" },
  { id: "history", name: "History", color: "#f6ca68", icon: "<path d=\"M4 20h16M6 20V9m4 11V9m4 11V9m4 11V9M3 8l9-5 9 5H3Z\"/><path d=\"M2 21h20\"/>" },
  { id: "science", name: "Science & Nature", color: "#61dfbc", icon: "<path d=\"M9 3h6m-5 0v6l-5.5 9.2A1.8 1.8 0 0 0 6 21h12a1.8 1.8 0 0 0 1.5-2.8L14 9V3\"/><path d=\"M7.5 15h9M9 12h6\"/>" },
  { id: "food", name: "Food & Drink", color: "#ffca70", icon: "<path d=\"M4 3v7a3 3 0 0 0 6 0V3M7 3v18m8-18v18m0-18c3 2 4 5 4 9h-4\"/>" },
  { id: "pop", name: "Pop Culture", color: "#c1a2ff", icon: "<path d=\"m12 3 2.5 5.1 5.6.8-4.1 4 1 5.7-5-2.7-5 2.7 1-5.7-4.1-4 5.6-.8L12 3Z\"/>" },
  { id: "general", name: "General Knowledge", color: "#82e4e8", icon: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9.5 9a2.6 2.6 0 1 1 4.7 1.5c-1.1 1.3-2.2 1.4-2.2 3.1M12 17.5v.1\"/>" },
  { id: "wildcard", name: "Wildcard", color: "#ff8d82", icon: "<path d=\"M4 7h6l4 10h6M4 17h6l4-10h6\"/><path d=\"M17 4l3 3-3 3m0 4 3 3-3 3\"/>" },
];

const CATEGORY_BY_ID = new Map(CATEGORIES.map((category) => [category.id, category]));
const QUESTION_BY_ID = new Map();
const DIFFICULTY_ORDER = { Easy: 0, Medium: 1, Hard: 2, Expert: 3 };
const screen = document.querySelector("#app");
let currentRoute = "home";
let activeMode = "daily";
let reviewOpen = false;
let audioContext = null;
let apiLoading = true;
let apiError = "";
let gameMessage = "";
let answerPending = false;
let currentChallenge = null;
let leaderboardData = { total: 0, entries: [] };
let categoryStatsData = new Map(CATEGORIES.map((category) => [category.id, { total: 0, correct: 0 }]));

function todayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function blankAnswers(length = 10) {
  return Array(length).fill(null);
}

function completedCount(answers) {
  return answers.filter((answer) => answer !== null).length;
}

function findNextQuestion(answers, after = -1) {
  return answers.findIndex((answer, index) => index > after && answer === null);
}

function makeEmptyState() {
  return { attempts: [], activeGames: { daily: null, practice: null }, lastResult: null, soundEnabled: false };
}

let state = makeEmptyState();
try { state.soundEnabled = localStorage.getItem("tenup-sound") === "true"; } catch {}

function saveState() {
  // Only preferences are local; scores are persisted on the server.
  try { localStorage.setItem("tenup-sound", String(state.soundEnabled)); } catch {}
}

function categoryById(id) {
  return CATEGORY_BY_ID.get(id) || CATEGORIES[CATEGORIES.length - 1];
}

function iconMarkup(category, extraClass = "") {
  return `<span class="category-icon ${extraClass}" style="--category:${category.color}" aria-hidden="true"><svg viewBox="0 0 24 24">${category.icon}</svg></span>`;
}

function logoArrow() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 17 12-12M7 5h10v10"/></svg>';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function sourceLinkMarkup(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return "";
    return `<a href="${escapeHtml(url.href)}" target="_blank" rel="noopener noreferrer">Source</a>`;
  } catch {
    return "";
  }
}

function getGameQuestions(game) {
  if (!game || !Array.isArray(game.questionIds)) return [];
  return game.questionIds.map((id) => QUESTION_BY_ID.get(id)).filter(Boolean);
}

function scoreAnswers(questionIds, answers) {
  return questionIds.reduce((score, id, index) => {
    const question = QUESTION_BY_ID.get(id);
    return score + (question && answers[index] !== null && answers[index] === question.answer ? 1 : 0);
  }, 0);
}

function dailyAttempts() {
  return state.attempts.filter((attempt) => attempt.mode === "daily" && attempt.date);
}

function completedDays() {
  return [...new Set(dailyAttempts().map((attempt) => attempt.date))].sort();
}

function calculateStreaks() {
  const days = completedDays();
  if (!days.length) return { current: 0, longest: 0 };
  const daySet = new Set(days);
  const today = new Date(`${todayKey()}T12:00:00Z`);
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  let current = 0;
  const lastActive = daySet.has(today.toISOString().slice(0,10)) ? today : daySet.has(yesterday.toISOString().slice(0,10)) ? yesterday : null;
  if (lastActive) {
    const cursor = new Date(lastActive);
    while (daySet.has(cursor.toISOString().slice(0,10))) {
      current += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
  }
  let longest = 0;
  let run = 0;
  let previous = null;
  for (const day of days) {
    const date = new Date(`${day}T12:00:00Z`);
    if (previous) {
      const difference = Math.round((date - previous) / 86400000);
      run = difference === 1 ? run + 1 : 1;
    } else run = 1;
    longest = Math.max(longest, run);
    previous = date;
  }
  return { current, longest };
}

function bestScore() {
  return state.attempts.reduce((best, attempt) => Math.max(best, attempt.score), 0);
}

function todayDailyGame() {
  return state.activeGames.daily;
}

function activeGameFor(mode) {
  return state.activeGames[mode] || null;
}

function identityOptionOrders(length) {
  return Array.from({ length }, () => [0, 1, 2, 3]);
}

async function apiRequest(url, options = {}) {
  const headers = { Accept: "application/json", ...options.headers };
  const request = { ...options, headers, credentials: "same-origin" };
  if (options.body && typeof options.body !== "string") {
    headers["Content-Type"] = "application/json";
    request.body = JSON.stringify(options.body);
  }
  const response = await fetch(url, request);
  let payload;
  try { payload = await response.json(); } catch { payload = {}; }
  if (!response.ok) throw new Error(payload.error || "TenUp couldn’t complete that request.");
  return payload;
}

function normalizeQuestion(raw, answerRecord = null) {
  const options = Array.isArray(raw.options) ? raw.options.map(String) : [];
  const record = answerRecord || raw;
  const correctIndex = Number.isInteger(record.correctIndex)
    ? record.correctIndex
    : typeof record.correctAnswer === "string" ? options.indexOf(record.correctAnswer) : null;
  const question = {
    id: raw.id,
    category: raw.category,
    difficulty: String(raw.difficulty || "").charAt(0).toUpperCase() + String(raw.difficulty || "").slice(1),
    question: raw.question || raw.prompt || "",
    options,
    answer: Number.isInteger(correctIndex) && correctIndex >= 0 ? correctIndex : null,
    answerIndex: Number.isInteger(record.answerIndex) ? record.answerIndex : null,
    fact: record.explanation || raw.explanation || "",
    sourceUrl: record.sourceUrl || raw.sourceUrl || "",
    isCorrect: typeof record.isCorrect === "boolean" ? record.isCorrect : null,
  };
  QUESTION_BY_ID.set(question.id, question);
  return question;
}

function gameFromDaily(challenge, dailyState) {
  if (!challenge?.questions?.length || !dailyState?.id) return null;
  const answerById = new Map((dailyState.answers || []).map((answer) => [answer.questionId, answer]));
  const questions = challenge.questions.map((question) => normalizeQuestion(question, answerById.get(question.id)));
  const questionIds = questions.map((question) => question.id);
  const answers = questions.map((question) => answerById.get(question.id)?.answerIndex ?? null);
  const next = findNextQuestion(answers);
  return {
    id: dailyState.id,
    challengeId: challenge.id,
    mode: "daily",
    date: challenge.date,
    status: dailyState.status,
    questionIds,
    optionOrders: identityOptionOrders(questions.length),
    answers,
    index: next === -1 ? questions.length - 1 : next,
    startedAt: Date.parse(dailyState.startedAt) || Date.now(),
  };
}

function gameFromPractice(practiceState) {
  if (!practiceState?.id || !Array.isArray(practiceState.questions)) return null;
  const questions = practiceState.questions.map((question) => normalizeQuestion(question));
  const questionIds = questions.map((question) => question.id);
  const answers = questions.map((question) => Number.isInteger(question.answerIndex) ? question.answerIndex : null);
  const next = findNextQuestion(answers);
  return {
    id: practiceState.id,
    mode: "practice",
    date: null,
    status: practiceState.completedAt ? "completed" : "in_progress",
    questionIds,
    optionOrders: identityOptionOrders(questions.length),
    answers,
    index: next === -1 ? questions.length - 1 : next,
    startedAt: Date.parse(practiceState.startedAt) || Date.now(),
  };
}

function attemptsFromStats(stats = {}) {
  const daily = (stats.daily || []).map((attempt) => ({
    id: attempt.attemptId,
    score: attempt.score,
    mode: "daily",
    date: attempt.date,
    durationSeconds: null,
    completedAt: Date.parse(attempt.completedAt) || null,
    questionIds: null,
    answers: null,
  }));
  const practice = (stats.practice || []).map((session) => ({
    id: session.sessionId,
    score: session.score,
    mode: "practice",
    date: null,
    durationSeconds: session.startedAt && session.completedAt ? Math.max(0, Math.round((Date.parse(session.completedAt) - Date.parse(session.startedAt)) / 1000)) : null,
    completedAt: Date.parse(session.completedAt) || null,
    questionIds: null,
    answers: null,
  }));
  return [...daily, ...practice].filter((attempt) => attempt.id && Number.isInteger(attempt.score)).sort((a, b) => (a.completedAt || 0) - (b.completedAt || 0)).slice(-500);
}

function applySnapshot(snapshot) {
  currentChallenge = snapshot.dailyChallenge || null;
  state.activeGames.daily = gameFromDaily(snapshot.dailyChallenge, snapshot.dailyState);
  state.activeGames.practice = gameFromPractice(snapshot.practiceState);
  state.attempts = attemptsFromStats(snapshot.stats);
  leaderboardData = snapshot.rankings || leaderboardData;
  categoryStatsData = new Map(CATEGORIES.map((category) => [category.id, snapshot.categoryStats?.[category.id] || { total: 0, correct: 0 }]));
  if (state.activeGames.daily?.status === "completed") state.activeGames.daily.status = "completed";
}

function attemptFromResult(result, mode, challengeId = null) {
  const answerById = new Map((result.answers || []).map((answer) => [answer.questionId, answer]));
  const questions = (result.questions || []).map((raw) => {
    const answer = mode === "daily" ? answerById.get(raw.id) : raw;
    return normalizeQuestion(raw, answer);
  });
  const questionIds = questions.map((question) => question.id);
  const answers = questions.map((question) => {
    const answer = mode === "daily" ? answerById.get(question.id) : question;
    return Number.isInteger(answer?.answerIndex) ? answer.answerIndex : null;
  });
  const completedAt = Date.parse(result.completedAt) || Date.now();
  const startedAt = Date.parse(result.startedAt) || completedAt;
  return {
    id: result.id,
    challengeId: mode === "daily" ? challengeId || result.challengeId || null : null,
    score: Number.isInteger(result.score) ? result.score : questions.reduce((total, question, index) => total + (answers[index] !== null && answers[index] === question.answer ? 1 : 0), 0),
    mode,
    date: result.date || currentChallenge?.date || null,
    durationSeconds: Math.max(0, Math.round((completedAt - startedAt) / 1000)),
    completedAt,
    questionIds,
    answers,
  };
}

async function openResult(mode, resultId, suppliedResult = null, challengeId = null) {
  try {
    const payload = suppliedResult ? { result: suppliedResult } : await apiRequest(`/api/game?mode=${encodeURIComponent(mode)}&resultId=${encodeURIComponent(resultId)}`);
    const attempt = attemptFromResult(payload.result, mode, challengeId);
    state.lastResult = attempt;
    state.attempts = [...state.attempts.filter((item) => item.id !== attempt.id), attempt].sort((a, b) => (a.completedAt || 0) - (b.completedAt || 0)).slice(-500);
    if (mode === "practice") state.activeGames.practice = null;
    if (mode === "daily" && state.activeGames.daily?.id === attempt.id) state.activeGames.daily.status = "completed";
    currentRoute = "results";
    apiError = "";
    render(attempt.id);
  } catch (error) {
    apiError = error.message;
    gameMessage = error.message;
    render();
  }
}

async function startGame(mode, restart = false) {
  const existing = activeGameFor(mode);
  if (answerPending) return;
  if (existing && !restart) {
    if (existing.status === "completed") return openResult(mode, existing.id, null, existing.challengeId);
    activeMode = mode;
    currentRoute = "game";
    render();
    return;
  }
  if (mode === "daily" && !currentChallenge?.id) {
    apiError = "Today’s challenge is temporarily unavailable.";
    render();
    return;
  }
  const practiceCategory = document.querySelector("#practice-category")?.value || null;
  const practiceDifficulty = document.querySelector("#practice-difficulty")?.value || null;
  answerPending = true;
  gameMessage = "";
  apiError = "";
  render();
  try {
    const challengeId = mode === "daily" ? new URL(window.location.href).searchParams.get("challenge") : null;
    const payload = await apiRequest("/api/game", {
      method: "POST",
      body: { action: mode === "daily" ? "start-daily" : "start-practice", ...(challengeId ? { challengeId } : {}), ...(mode === "practice" ? {category: practiceCategory, difficulty: practiceDifficulty} : {}) },
    });
    const game = mode === "daily" ? gameFromDaily(payload.dailyChallenge, payload.dailyState) : gameFromPractice(payload.practiceState);
    if (!game) throw new Error("The game could not be started. Please try again.");
    currentChallenge = payload.dailyChallenge || currentChallenge;
    state.activeGames[mode] = game;
    activeMode = mode;
    currentRoute = "game";
    if (game.status === "completed") return openResult(mode, game.id, null, game.challengeId);
  } catch (error) {
    apiError = error.message;
  } finally {
    answerPending = false;
    render();
  }
}

async function completeGame(game, result = null) {
  if (!game || completedCount(game.answers) !== game.questionIds.length) return;
  await openResult(game.mode, game.id, result, game.challengeId);
}

function currentAttempt() {
  return state.lastResult || state.attempts[state.attempts.length - 1] || null;
}

function setNavigation(route) {
  const activeRoute = route === "game" || route === "results" ? "home" : route;
  document.querySelectorAll(".bottom-nav [data-route], .desktop-nav [data-route]").forEach((button) => {
    if (button.dataset.route === activeRoute) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

function renderHome() {
  const game = todayDailyGame();
  const isChallenge = new URL(window.location.href).searchParams.has("challenge");
  const buttonLabel = apiLoading ? "Loading today’s Ten…" : game?.status === "completed" ? isChallenge ? "See the challenged result" : "See today’s result" : game ? isChallenge ? "Continue the challenged Ten" : "Continue today’s Ten" : currentChallenge ? isChallenge ? "Play the challenged Ten" : "Play Today’s Ten" : "Today’s Ten is loading";
  const challengeDate = currentChallenge?.date ? new Date(`${currentChallenge.date}T12:00:00`).toLocaleDateString(undefined, { month: "long", day: "numeric" }) : "Today";
  const storageMessage = apiError ? escapeHtml(apiError) : apiLoading ? "Connecting to your player profile…" : "Your progress saves to your private player profile.";
  return `<section class="page home-page">
    <div class="hero">
      <div class="hero-kicker">${isChallenge ? "A FRIEND CHALLENGED YOU" : `THE DAILY TEN · ${escapeHtml(challengeDate)}`}</div>
      <h1>Think you can get</h1>
      <span class="hero-score">10/10?</span>
      <p class="hero-copy">10 questions. 10 categories. Every day.</p>
      <button class="play-button" type="button" data-action="start-daily" ${apiLoading || !currentChallenge ? "disabled" : ""}>${logoArrow()}<span>${buttonLabel}</span></button>
      <p class="hero-meta">Free to play <span>·</span> No sign-up <span>·</span> 3 minutes</p>
      <p class="storage-note" role="status">${storageMessage}</p>
      ${apiError && !apiLoading ? '<button class="action-button" type="button" data-action="retry-connection">Retry connection</button>' : ""}
    </div>
    <section aria-labelledby="category-heading">
      <div class="section-heading"><h2 id="category-heading">Ten categories. One big finish.</h2><p>One question from each subject</p></div>
      <div class="category-grid">${CATEGORIES.map((category, index) => `<article class="category-tile" style="--category:${category.color}">${iconMarkup(category)}<div><div class="category-name">${category.name}</div><div class="category-round">Round ${String(index + 1).padStart(2, "0")}</div></div></article>`).join("")}</div>
    </section>
    <p class="page-footer">Daily progress and scores are verified and saved on the server. Practice remains separate from your daily streak.</p>
  </section>`;
}

function progressMarkup(game, questions, index) {
  return `<div class="progress-track" role="progressbar" aria-label="Challenge progress" aria-valuemin="0" aria-valuemax="10" aria-valuenow="${completedCount(game.answers)}">${questions.map((question, position) => {
    const answer = game.answers[position];
    const classes = ["progress-segment"];
    if (answer !== null) classes.push(answer === question.answer ? "is-correct" : "is-incorrect");
    else if (position === index) classes.push("is-current");
    return `<span class="${classes.join(" ")}" aria-hidden="true"></span>`;
  }).join("")}</div>`;
}

function renderGame() {
  const game = currentRoute === "game" ? activeGameFor(activeMode) : null;
  if (!game) return renderHome();
  const questions = getGameQuestions(game);
  if (questions.length !== 10) return renderHome();
  let index = game.index;
  if (!Number.isInteger(index) || index < 0 || index > 9) index = 0;
  const question = questions[index];
  const category = categoryById(question.category);
  const selected = game.answers[index];
  const locked = selected !== null;
  const currentScore = scoreAnswers(game.questionIds, game.answers);
  const isLast = findNextQuestion(game.answers, index) === -1;
  const optionOrder = game.optionOrders?.[index] || [0, 1, 2, 3];
  const choices = optionOrder.map((optionIndex, choiceIndex) => {
    let stateClass = "";
    if (locked && optionIndex === question.answer) stateClass = "is-correct";
    else if (locked && optionIndex === selected && selected !== question.answer) stateClass = "is-wrong";
    else if (locked) stateClass = "is-muted";
    return `<button class="answer-button ${stateClass}" type="button" data-action="answer" data-answer="${choiceIndex}" ${locked || answerPending ? "disabled" : ""} aria-pressed="${selected === optionIndex}"><span class="answer-letter">${String.fromCharCode(65 + choiceIndex)}</span><span>${escapeHtml(question.options[optionIndex])}</span></button>`;
  }).join("");
  const feedback = locked ? `<div class="feedback" role="status"><div class="feedback-head ${selected === question.answer ? "is-correct" : "is-wrong"}">${selected === question.answer ? "Correct. Nice one." : `Not quite. The answer is ${escapeHtml(question.options[question.answer])}.`}</div><p>${escapeHtml(question.fact)} ${sourceLinkMarkup(question.sourceUrl)}</p></div><button class="next-button" type="button" data-action="next-question">${isLast ? "See your results" : "Next question"} <span aria-hidden="true">→</span></button>` : "";
  const modeLabel = game.mode === "daily" ? "TODAY’S DAILY TEN" : "PRACTICE ROUND";
  return `<section class="page game-page" aria-labelledby="question-title">
    <div class="game-topline"><span>Question ${index + 1} of ${questions.length} <span class="screen-reader-only">· ${modeLabel}</span></span><span class="score-label">Score ${currentScore}/${questions.length}</span></div>
    ${progressMarkup(game, questions, index)}
    <article class="panel question-card" style="--category:${category.color}">
      <div class="question-meta"><div class="question-category">${iconMarkup(category)}<span>${category.name}</span></div><span class="difficulty">${question.difficulty}</span></div>
      <h1 class="question-title" id="question-title">${escapeHtml(question.question)}</h1>
    </article>
    <div class="answers" role="group" aria-label="Answer choices">${choices}</div>
    ${answerPending ? '<p class="result-status" role="status">Checking your answer…</p>' : gameMessage ? `<p class="result-status" role="alert">${escapeHtml(gameMessage)}</p>` : ""}
    ${feedback}
  </section>`;
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "—";
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function formatChallengeDate(date) {
  if (!date) return "Daily Ten";
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function resultCopy(score, mode) {
  const prefix = mode === "daily" ? "You finished this daily Ten." : "Practice round complete.";
  if (score === 10) return { title: "A perfect Ten!", message: `${prefix} Every answer, absolutely right.` };
  if (score >= 8) return { title: "Brilliant run.", message: `${prefix} You were only a step from perfect.` };
  if (score >= 5) return { title: "Nicely played.", message: `${prefix} A few new facts for next time.` };
  return { title: "That’s a proper start.", message: `${prefix} The fun part is knowing a little more now.` };
}

function resultTiles(attempt, questions) {
  return questions.map((question, index) => {
    const correct = attempt.answers?.[index] === question.answer;
    return `<span class="result-tile ${correct ? "is-correct" : "is-wrong"}" aria-label="Question ${index + 1}: ${correct ? "correct" : "incorrect"}">${correct ? "✓" : "×"}</span>`;
  }).join("");
}

function attemptCategoryStats(attempt) {
  if (!attempt.questionIds || !attempt.answers) return [];
  return attempt.questionIds.map((id, index) => {
    const question = QUESTION_BY_ID.get(id);
    return question ? { question, correct: attempt.answers[index] === question.answer } : null;
  }).filter(Boolean);
}

function renderReview(attempt, questions) {
  if (!reviewOpen) return "";
  return `<div class="review-list">${questions.map((question, index) => {
    const category = categoryById(question.category);
    const selected = attempt.answers?.[index];
    const correct = selected === question.answer;
    return `<article class="review-item"><div class="review-item-top">${iconMarkup(category)}<span>${category.name}</span><span class="review-result ${correct ? "is-correct" : "is-wrong"}">${correct ? "Correct" : "Missed"}</span></div><h3>${escapeHtml(question.question)}</h3><p>Your answer: ${escapeHtml(question.options[selected] ?? "No answer recorded")} · Correct answer: ${escapeHtml(question.options[question.answer])}<br>${escapeHtml(question.fact)} ${sourceLinkMarkup(question.sourceUrl)}</p></article>`;
  }).join("")}</div>`;
}

function createConfetti() {
  const wrapper = document.createElement("div");
  wrapper.className = "confetti";
  wrapper.setAttribute("aria-hidden", "true");
  for (let index = 0; index < 36; index += 1) {
    const piece = document.createElement("span");
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.animationDelay = `${Math.random() * 0.8}s`;
    piece.style.animationDuration = `${1.8 + Math.random() * 1.2}s`;
    piece.style.setProperty("--drift", `${Math.round(Math.random() * 130 - 65)}px`);
    wrapper.append(piece);
  }
  document.querySelector(".confetti")?.remove();
  document.body.append(wrapper);
  window.setTimeout(() => wrapper.remove(), 3600);
}

function renderResults(attempt = currentAttempt()) {
  if (!attempt) return renderHome();
  const questions = attempt.questionIds ? getGameQuestions({ questionIds: attempt.questionIds }) : [];
  const copy = resultCopy(attempt.score, attempt.mode);
  const streaks = calculateStreaks();
  const best = bestScore();
  const categories = attemptCategoryStats(attempt);
  const timeLabel = attempt.durationSeconds === null ? "—" : formatDuration(attempt.durationSeconds);
  const dailyStreakLabel = attempt.mode === "daily" ? `${streaks.current} day${streaks.current === 1 ? "" : "s"}` : "—";
  const resultTilesMarkup = questions.length === 10 ? resultTiles(attempt, questions) : "";
  const categoryBreakdown = categories.length ? `<section class="panel result-extra"><h2>Category breakdown</h2><div class="result-categories">${categories.map(({ question, correct }) => {
    const category = categoryById(question.category);
    return `<div class="result-category">${iconMarkup(category)}<span>${category.name}</span><span class="result-category-mark ${correct ? "is-correct" : "is-wrong"}" aria-label="${correct ? "Correct" : "Incorrect"}">${correct ? "✓" : "×"}</span></div>`;
  }).join("")}</div><button class="action-button review-button" type="button" data-action="toggle-review" aria-expanded="${reviewOpen}">${reviewOpen ? "Hide answer review" : "Review answers"}</button>${renderReview(attempt, questions)}</section>` : "";
  return `<section class="page results-page" aria-labelledby="results-title">
    <div class="panel results-hero">
      <div class="results-overline">${attempt.mode === "daily" ? `TENUP · ${escapeHtml(formatChallengeDate(attempt.date))} DAILY TEN` : "TENUP · PRACTICE ROUND"}</div>
      <h1 class="results-title" id="results-title">${copy.title}</h1>
      <p class="results-subtitle">${copy.message}</p>
      <div class="score-ring" style="--score-angle:${attempt.score * 36}deg" role="img" aria-label="Final score ${attempt.score} out of 10"><div class="score-number">${attempt.score}<span>OUT OF 10</span></div></div>
      <div class="result-tiles" aria-label="${attempt.score} correct answers out of 10">${resultTilesMarkup}</div>
      <div class="result-stats"><div class="result-stat"><strong>${timeLabel}</strong><span>Time</span></div><div class="result-stat"><strong>${best}/10</strong><span>Personal best</span></div><div class="result-stat"><strong>${dailyStreakLabel}</strong><span>Daily streak</span></div></div>
      <div class="result-actions"><button class="action-button primary-action" type="button" data-action="share-results">Share results</button><button class="action-button" type="button" data-action="challenge-friend">Challenge a friend</button><button class="action-button" type="button" data-action="download-card">Save result card</button><button class="action-button" type="button" data-action="play-again">Play again</button></div>
      <p class="result-status" id="share-status" role="status" aria-live="polite"></p>
    </div>
    ${categoryBreakdown}
    <p class="page-footer">Your completed score is verified by TenUp and saved to your private player profile. Practice results do not affect your daily streak.</p>
  </section>`;
}

function calculateCategoryPerformance() {
  return categoryStatsData;
}

function weeklyActivity() {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - day);
  const done = new Set(completedDays());
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const key = todayKey(date);
    return { key, date, isDone: done.has(key), isFuture: date > new Date(now.getFullYear(), now.getMonth(), now.getDate()) };
  });
}

function achievementData(streaks) {
  const count = state.attempts.length;
  const perfect = state.attempts.some((attempt) => attempt.score === 10);
  const targets = [
    { id: "first", title: "First Ten", detail: "Finish your first round", value: Math.min(count, 1), goal: 1, icon: "<path d=\"m5 12 4 4L19 6\"/>" },
    { id: "perfect", title: "Perfect Ten", detail: "Get all ten right", value: perfect ? 1 : 0, goal: 1, icon: "<path d=\"m12 3 2.7 5.5 6 .9-4.4 4.3 1 6-5.3-2.8-5.3 2.8 1-6-4.4-4.3 6-.9L12 3Z\"/>" },
    { id: "streak", title: "Three in a row", detail: "Keep a three-day daily streak", value: Math.min(streaks.longest, 3), goal: 3, icon: "<path d=\"M12 3c1 3-1 4-1 6 1-1 2-2 3-3 2 3 4 5 4 8a6 6 0 0 1-12 0c0-2 1-4 3-6 0 2 1 3 2 3 0-3 0-5 1-8Z\"/>" },
    { id: "regular", title: "Regular player", detail: "Complete five rounds", value: Math.min(count, 5), goal: 5, icon: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/>" },
  ];
  const earned = targets.filter((achievement) => achievement.value >= achievement.goal).length;
  const next = targets.find((achievement) => achievement.value < achievement.goal);
  return { targets, earned, next };
}

function renderStats() {
  const attempts = state.attempts;
  const streaks = calculateStreaks();
  const scores = attempts.map((attempt) => attempt.score);
  const average = scores.length ? (scores.reduce((total, score) => total + score, 0) / scores.length).toFixed(1) : "—";
  const perfects = scores.filter((score) => score === 10).length;
  const best = scores.length ? Math.max(...scores) : "—";
  const categoryStats = calculateCategoryPerformance();
  const categoryTotal = [...categoryStats.values()].reduce((total, category) => total + category.total, 0);
  const categoryCorrect = [...categoryStats.values()].reduce((total, category) => total + category.correct, 0);
  const accuracy = categoryTotal ? `${Math.round(categoryCorrect / categoryTotal * 100)}%` : "—";
  const week = weeklyActivity();
  const achievements = achievementData(streaks);
  const recent = [...attempts].reverse().slice(0, 5);
  return `<section class="page stats-page" aria-labelledby="stats-title">
    <div class="stats-header"><div><div class="section-kicker">Your verified game history</div><h1 class="screen-title" id="stats-title">My Stats</h1><p>Your progress, saved to your private player profile.</p></div></div>
    <div class="stats-grid"><article class="stat-card"><strong>${attempts.length}</strong><span>Games completed</span></article><article class="stat-card"><strong>${streaks.current}</strong><span>Current streak</span></article><article class="stat-card"><strong>${streaks.longest}</strong><span>Longest streak</span></article><article class="stat-card"><strong>${average}</strong><span>Average score</span></article><article class="stat-card"><strong>${best}</strong><span>Personal best</span></article><article class="stat-card"><strong>${perfects}</strong><span>Perfect scores</span></article></div>
    <div class="stats-columns">
      <div class="stats-column">
        <section class="panel stats-panel"><h2>This week</h2><p class="stats-panel-subtitle">A day lights up when you complete the daily Ten.</p><div class="week-grid">${week.map(({ key, date, isDone, isFuture }) => `<div class="week-day"><div class="week-date ${isDone ? "is-complete" : ""}" role="img" aria-label="${escapeHtml(date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))}${isDone ? ", completed" : isFuture ? ", upcoming" : ", not completed"}" title="${key}">${isDone ? "✓" : date.getDate()}</div><div class="week-day-name">${date.toLocaleDateString(undefined, { weekday: "short" })}</div></div>`).join("")}</div><p class="week-legend">${completedDays().filter((date) => week.some((day) => day.key === date)).length} of 7 daily challenges completed</p></section>
        <section class="panel stats-panel" style="margin-top:12px"><h2>Category accuracy</h2><p class="stats-panel-subtitle">${categoryTotal ? `${accuracy} across ${categoryTotal} answered questions` : "Build a record as you play; no sample stats here."}</p>${categoryTotal ? `<div class="category-stats">${CATEGORIES.map((category) => {
    const stat = categoryStats.get(category.id);
    const percent = stat.total ? Math.round(stat.correct / stat.total * 100) : 0;
    return `<div class="category-stat-row"><div class="category-stat-label">${iconMarkup(category)}<span>${category.name}</span></div><span class="category-stat-value">${stat.total ? `${stat.correct}/${stat.total}` : "—"}</span><div class="category-stat-bar"><div class="category-stat-fill" style="--category:${category.color};width:${percent}%"></div></div></div>`;
  }).join("")}</div>` : ""}</section>
      </div>
      <div class="stats-column">
        <section class="panel stats-panel"><h2>Achievements <span style="color:var(--gold)">${achievements.earned}/${achievements.targets.length}</span></h2><p class="stats-panel-subtitle">A little progress worth coming back for.</p><div class="achievement-list">${achievements.targets.map((achievement) => {
    const earned = achievement.value >= achievement.goal;
    const percent = Math.round(achievement.value / achievement.goal * 100);
    return `<article class="achievement"><span class="achievement-icon" aria-hidden="true"><svg viewBox="0 0 24 24">${achievement.icon}</svg></span><div class="achievement-copy"><strong>${achievement.title}${earned ? " · Earned" : ""}</strong><span>${achievement.detail}</span>${!earned ? `<div class="achievement-progress" role="progressbar" aria-label="${achievement.title} progress" aria-valuemin="0" aria-valuemax="${achievement.goal}" aria-valuenow="${achievement.value}"><span style="width:${percent}%"></span></div>` : ""}</div></article>`;
  }).join("")}</div>${achievements.next ? `<p class="stats-panel-subtitle" style="margin-top:12px">Next up: ${achievements.next.title} — ${achievements.next.value} of ${achievements.next.goal}.</p>` : "<p class=\"stats-panel-subtitle\" style=\"margin-top:12px\">You’ve collected every achievement. Keep your streak going.</p>"}</section>
        <section class="panel stats-panel" style="margin-top:12px"><h2>Recent rounds</h2>${recent.length ? `<div class="recent-list">${recent.map((attempt) => `<div class="recent-row"><span>${attempt.date ? new Date(`${attempt.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Earlier result"} · ${attempt.mode === "practice" ? "Practice" : attempt.mode === "legacy" ? "Earlier" : "Daily"}</span><strong>${attempt.score}/10</strong></div>`).join("")}</div>` : "<p class=\"empty-state\">Your first completed round will show up here. No made-up stats.</p>"}</section>
      </div>
    </div>
    <p class="stats-disclaimer">Stats are based on completed games verified by the TenUp server. Your private player cookie keeps this activity linked without requiring an account.</p>
  </section>`;
}

function renderPractice() {
  const game = activeGameFor("practice");
  return `<section class="page" aria-labelledby="practice-title"><div class="page-intro"><div class="section-kicker">No streak pressure</div><h1 class="screen-title" id="practice-title">Practice</h1><p>Take another run through verified questions. Practice won’t affect your daily streak.</p></div><div class="panel practice-actions"><label for="practice-category">Category for new rounds</label><select id="practice-category"><option value="">All categories</option>${CATEGORIES.map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("")}</select><label for="practice-difficulty">Difficulty</label><select id="practice-difficulty"><option value="">Mixed difficulty</option>${["easy","medium","hard","expert"].map(d=>`<option value="${d}">${d[0].toUpperCase()+d.slice(1)}</option>`).join("")}</select><button class="play-button" type="button" data-action="${game ? "continue-practice" : "start-practice"}" ${apiLoading ? "disabled" : ""}>${logoArrow()}<span>${game ? "Continue practice" : "Start a practice round"}</span></button><div class="practice-callout">Your answers and progress are saved on the server.</div>${game ? '<button class="action-button review-button" type="button" data-action="restart-practice">Start a fresh practice round</button>' : ""}${apiError ? `<p class="result-status" role="alert">${escapeHtml(apiError)}</p>` : ""}</div></section>`;
}

function renderRankings() {
  const entries = leaderboardData.entries || [];
  const rows = entries.length ? `<ol class="ranking-list">${entries.map((entry) => `<li><span class="ranking-place">${entry.place}</span><span class="ranking-player">Daily player</span><strong>${entry.score}/10</strong><span class="ranking-time">${entry.completedAt ? new Date(entry.completedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "—"}</span></li>`).join("")}</ol>` : `<p class="empty-state">No completed scores are recorded for today yet. Be the first to play.</p>`;
  return `<section class="page" aria-labelledby="rankings-title"><div class="page-intro"><div class="section-kicker">Server-verified scores</div><h1 class="screen-title" id="rankings-title">Rankings</h1><p>Today’s top verified scores, ordered by score and then finish time.</p></div><div class="panel rankings-card"><div class="rankings-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0ZM7 7H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4"/></svg></div><h2>Today’s daily leaderboard</h2><p>${leaderboardData.total || 0} completed ${leaderboardData.total === 1 ? "score" : "scores"} recorded</p>${apiError ? `<p class="result-status" role="alert">${escapeHtml(apiError)}</p>` : rows}</div></section>`;
}

function render(attemptId) {
  setNavigation(currentRoute);
  if (currentRoute === "home") screen.innerHTML = renderHome();
  else if (currentRoute === "practice") screen.innerHTML = renderPractice();
  else if (currentRoute === "rankings") screen.innerHTML = renderRankings();
  else if (currentRoute === "stats") screen.innerHTML = renderStats();
  else if (currentRoute === "game") screen.innerHTML = renderGame();
  else if (currentRoute === "results") {
    const attempt = attemptId ? state.attempts.find((entry) => entry.id === attemptId) : currentAttempt();
    screen.innerHTML = renderResults(attempt);
    if (attempt?.score === 10) createConfetti();
  }
  updateSoundToggle();
}

function updateSoundToggle() {
  const button = document.querySelector("[data-action='toggle-sound']");
  if (!button) return;
  button.setAttribute("aria-pressed", String(state.soundEnabled));
  button.setAttribute("aria-label", state.soundEnabled ? "Turn sound off" : "Turn sound on");
  button.querySelector("span").textContent = state.soundEnabled ? "Sound on" : "Sound off";
}

function playSound(isCorrect) {
  if (!state.soundEnabled) return;
  try {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return;
    audioContext ||= new AudioContextConstructor();
    if (audioContext.state === "suspended") audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(isCorrect ? 660 : 220, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(isCorrect ? 880 : 165, audioContext.currentTime + 0.12);
    gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.075, audioContext.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.18);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.19);
  } catch {}
}

function displayStatus(message) {
  const status = document.querySelector("#share-status");
  if (status) status.textContent = message;
}

function sharePayload(attempt, challenge = false) {
  const squares = attempt.questionIds && attempt.answers ? attempt.questionIds.map((id, index) => attempt.answers[index] === QUESTION_BY_ID.get(id).answer ? "🟩" : "🟥") : [];
  const rows = `${squares.slice(0, 5).join("")}${squares.length > 5 ? ` ${squares.slice(5).join("")}` : ""}`;
  const heading = attempt.mode === "daily" ? `TenUp · ${formatChallengeDate(attempt.date)}` : "TenUp · Practice";
  const prompt = challenge ? "Think you can beat me?" : "Think you can get 10/10?";
  const linkUrl = new URL(window.location.pathname, window.location.origin);
  if (challenge && attempt.mode === "daily" && attempt.challengeId) linkUrl.searchParams.set("challenge", attempt.challengeId);
  return `${heading}\n\n${attempt.score}/10\n\n${rows}\n\n${prompt}\n${linkUrl.toString()}`;
}

async function shareResult(challenge = false) {
  const attempt = currentAttempt();
  if (!attempt) return;
  const text = sharePayload(attempt, challenge);
  try {
    if (navigator.share) {
      const shareUrl = new URL(window.location.pathname, window.location.origin);
      if (challenge && attempt.mode === "daily" && attempt.challengeId) shareUrl.searchParams.set("challenge", attempt.challengeId);
      await navigator.share({ title: "TenUp results", text, url: shareUrl.toString() });
      displayStatus(challenge ? "Challenge shared." : "Results shared.");
      return;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      displayStatus(challenge ? "Challenge copied. Send it to a friend." : "Results copied. Paste them anywhere.");
      return;
    }
    displayStatus("Sharing isn’t available in this browser. Try the Save result card button.");
  } catch (error) {
    if (error?.name === "AbortError") return;
    try {
      await navigator.clipboard.writeText(text);
      displayStatus("Sharing closed. Results copied instead.");
    } catch {
      displayStatus("Sharing isn’t available in this browser. Try the Save result card button.");
    }
  }
}

function downloadResultCard(attempt) {
  if (!attempt?.questionIds || !attempt?.answers) {
    displayStatus("There’s no answer card available for this earlier result.");
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const context = canvas.getContext("2d");
  if (!context) {
    displayStatus("Image export isn’t available in this browser.");
    return;
  }
  const background = context.createLinearGradient(0, 0, 1200, 630);
  background.addColorStop(0, "#311861");
  background.addColorStop(1, "#24104F");
  context.fillStyle = background;
  context.fillRect(0, 0, 1200, 630);
  const glow = context.createRadialGradient(600, 40, 10, 600, 40, 580);
  glow.addColorStop(0, "rgba(124,58,237,.42)");
  glow.addColorStop(1, "rgba(124,58,237,0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, 1200, 440);
  context.textBaseline = "middle";
  context.textAlign = "left";
  context.fillStyle = "#ffffff";
  context.font = "800 46px Trebuchet MS, Arial, sans-serif";
  context.fillText("Ten", 68, 71);
  context.fillStyle = "#FFD447";
  context.fillText("Up", 160, 71);
  context.strokeStyle = "#FFD447";
  context.lineWidth = 7;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(221, 79); context.lineTo(250, 48); context.lineTo(250, 66); context.moveTo(250, 48); context.lineTo(232, 48); context.stroke();
  context.fillStyle = "#D5C8EF";
  context.font = "700 19px Trebuchet MS, Arial, sans-serif";
  context.fillText(attempt.mode === "daily" ? `DAILY TEN · ${formatChallengeDate(attempt.date).toUpperCase()}` : "PRACTICE ROUND", 70, 130);
  context.fillStyle = "#FFD447";
  context.font = "900 132px Trebuchet MS, Arial, sans-serif";
  context.fillText(`${attempt.score}/10`, 65, 288);
  context.fillStyle = "#ffffff";
  context.font = "700 29px Trebuchet MS, Arial, sans-serif";
  context.fillText(attempt.score === 10 ? "A perfect Ten." : "Think you can beat me?", 70, 366);
  const startX = 70;
  const startY = 430;
  const size = 70;
  const gap = 23;
  attempt.questionIds.forEach((id, index) => {
    const correct = attempt.answers[index] === QUESTION_BY_ID.get(id).answer;
    const x = startX + index * (size + gap);
    context.fillStyle = correct ? "#167854" : "#8B3B51";
    context.beginPath();
    context.roundRect(x, startY, size, size, 16);
    context.fill();
    context.fillStyle = correct ? "#D9FFED" : "#FFE8EB";
    context.font = "800 38px Trebuchet MS, Arial, sans-serif";
    context.textAlign = "center";
    context.fillText(correct ? "✓" : "×", x + size / 2, startY + size / 2 + 2);
  });
  context.textAlign = "right";
  context.fillStyle = "#C8B9EB";
  context.font = "700 18px Trebuchet MS, Arial, sans-serif";
  context.fillText("10 questions. 10 categories. Every day.", 1130, 568);
  canvas.toBlob((blob) => {
    if (!blob) {
      displayStatus("Couldn’t create the result image. Please try again.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `tenup-${attempt.mode === "daily" ? "001" : "practice"}-${attempt.score}-out-of-10.png`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    displayStatus("Your TenUp result card is ready.");
  }, "image/png");
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  saveState();
  updateSoundToggle();
  if (state.soundEnabled) {
    try {
      const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      if (AudioContextConstructor) {
        audioContext ||= new AudioContextConstructor();
        if (audioContext.state === "suspended") audioContext.resume();
      }
    } catch {}
  }
}

async function handleAnswer(choice) {
  const game = currentRoute === "game" ? activeGameFor(activeMode) : null;
  if (answerPending || !game || !Number.isInteger(choice) || choice < 0 || choice > 3 || game.answers[game.index] !== null) return;
  const question = QUESTION_BY_ID.get(game.questionIds[game.index]);
  if (!question) return;
  const choiceIndex = game.optionOrders?.[game.index]?.[choice] ?? choice;
  answerPending = true;
  gameMessage = "";
  render();
  try {
    const payload = await apiRequest("/api/game", {
      method: "POST",
      body: { action: "answer", mode: game.mode, sessionId: game.id, questionId: question.id, choiceIndex },
    });
    const answer = payload.answer;
    const correctIndex = Number.isInteger(answer.correctIndex)
      ? answer.correctIndex
      : question.options.indexOf(answer.correctAnswer);
    question.answer = correctIndex;
    question.fact = answer.explanation || "";
    question.sourceUrl = answer.sourceUrl || "";
    question.isCorrect = answer.isCorrect;
    game.answers[game.index] = answer.answerIndex;
    playSound(answer.isCorrect);
    if (answer.completed) { game.status = "completed"; game.completedResult = payload.result; }
  } catch (error) {
    gameMessage = error.message;
  } finally {
    answerPending = false;
    if (currentRoute !== "results") render();
  }
}

function handleClick(event) {
  const target = event.target.closest("[data-action], [data-route]");
  if (!target) return;
  if (answerPending && target.dataset.action !== "toggle-sound") return;
  if (target.dataset.route) {
    currentRoute = target.dataset.route;
    reviewOpen = false;
    if (currentRoute === "game" && !state.activeGames.daily && !state.activeGames.practice) currentRoute = "home";
    render();
    document.querySelector("#main-content").focus({ preventScroll: true });
    return;
  }
  const action = target.dataset.action;
  if (action === "retry-connection") void loadSnapshot();
  else if (action === "toggle-sound") toggleSound();
  else if (action === "start-daily") void startGame("daily");
  else if (action === "start-practice") void startGame("practice");
  else if (action === "restart-practice") void startGame("practice", true);
  else if (action === "continue-practice") {
    activeMode = "practice";
    currentRoute = "game";
    render();
  } else if (action === "answer") void handleAnswer(Number(target.dataset.answer));
  else if (action === "next-question") {
    const game = activeGameFor(activeMode);
    if (!game) return;
    const nextIndex = findNextQuestion(game.answers, game.index);
    if (nextIndex === -1) completeGame(game, game.completedResult);
    else {
      game.index = nextIndex;
      saveState();
      render();
    }
  } else if (action === "share-results") shareResult(false);
  else if (action === "challenge-friend") shareResult(true);
  else if (action === "download-card") downloadResultCard(currentAttempt());
  else if (action === "play-again") {
    const attempt = currentAttempt();
    startGame(attempt?.mode === "practice" ? "practice" : "daily");
  } else if (action === "toggle-review") {
    reviewOpen = !reviewOpen;
    render();
  }
}

function handleAnswerKeys(event) {
  if (currentRoute !== "game" || !/^[1-4]$/.test(event.key)) return;
  const game = activeGameFor(activeMode);
  if (!game || game.answers[game.index] !== null) return;
  event.preventDefault();
  handleAnswer(Number(event.key) - 1);
}

function initialise() {
  document.addEventListener("click", handleClick);
  document.addEventListener("keydown", handleAnswerKeys);
  render();
  void loadSnapshot();
}

function loadSnapshot() {
  apiLoading = true;
  apiError = "";
  render();
  const challengeId = new URL(window.location.href).searchParams.get("challenge");
  const snapshotUrl = challengeId ? `/api/game?view=rankings&challenge=${encodeURIComponent(challengeId)}` : "/api/game?view=rankings";
  return apiRequest(snapshotUrl)
    .then(async (snapshot) => {
      applySnapshot(snapshot);
      apiLoading = false;
      apiError = "";
      const url = new URL(window.location.href);
      if (!url.searchParams.has("challenge") && state.activeGames.daily?.status === "completed") {
        activeMode = "daily";
        await openResult("daily", state.activeGames.daily.id, null, state.activeGames.daily.challengeId);
      } else if (!url.searchParams.has("challenge") && state.activeGames.daily) {
        activeMode = "daily";
        currentRoute = "game";
      } else if (!url.searchParams.has("challenge") && state.activeGames.practice) {
        activeMode = "practice";
        currentRoute = "practice";
      } else {
        currentRoute = "home";
      }
    })
    .catch((error) => {
      apiError = error.message;
      currentRoute = "home";
    })
    .finally(() => {
      apiLoading = false;
      render();
    });
}

initialise();
