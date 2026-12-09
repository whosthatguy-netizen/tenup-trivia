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

const QUESTIONS = [
  { id: "geo-kyoto", category: "geography", difficulty: "Easy", question: "Which country is home to the city of Kyoto?", options: ["China", "Japan", "South Korea", "Vietnam"], answer: 1, fact: "Kyoto served as Japan’s imperial capital for more than a thousand years.", legacyIndex: 0 },
  { id: "film-central-perk", category: "movies", difficulty: "Easy", question: "What is the name of the coffee shop in Friends?", options: ["Central Perk", "Monk’s Café", "The Coffee Bean", "Luke’s Diner"], answer: 0, fact: "Central Perk is the fictional coffeehouse where the friends often meet.", legacyIndex: 1 },
  { id: "food-hummus", category: "food", difficulty: "Easy", question: "What is the main ingredient in traditional hummus?", options: ["Lentils", "Potatoes", "Chickpeas", "Peas"], answer: 2, fact: "Chickpeas are blended with tahini, lemon, and other ingredients to make traditional hummus.", legacyIndex: 2 },
  { id: "sports-basketball", category: "sports", difficulty: "Medium", question: "How many players from one team are on the court during standard basketball play?", options: ["4", "6", "7", "5"], answer: 3, fact: "A standard basketball team has five players on the court at a time.", legacyIndex: 3 },
  { id: "music-queen", category: "music", difficulty: "Medium", question: "Which band released “Bohemian Rhapsody” as a single in 1975?", options: ["Queen", "Pink Floyd", "The Beatles", "Fleetwood Mac"], answer: 0, fact: "Queen released the song as a single in 1975; it also appears on A Night at the Opera.", legacyIndex: 4 },
  { id: "history-titanic", category: "history", difficulty: "Medium", question: "In which year did the Titanic sink?", options: ["1905", "1912", "1918", "1922"], answer: 1, fact: "The Titanic sank in the North Atlantic on April 15, 1912.", legacyIndex: 5 },
  { id: "general-piano", category: "general", difficulty: "Medium", question: "How many keys does a standard full-size piano have?", options: ["76", "88", "92", "96"], answer: 1, fact: "A standard full-size piano has 88 keys: 52 white and 36 black.", legacyIndex: 8 },
  { id: "science-jupiter", category: "science", difficulty: "Hard", question: "Among the eight planets, which has the shortest sidereal rotation period?", options: ["Mars", "Earth", "Jupiter", "Neptune"], answer: 2, fact: "Jupiter completes a sidereal rotation in about 9 hours and 56 minutes, the shortest planetary day in the Solar System.", legacyIndex: 6 },
  { id: "pop-anduril", category: "pop", difficulty: "Hard", question: "In The Lord of the Rings films, what is the name of the sword reforged for Aragorn?", options: ["Narsil", "Glamdring", "Sting", "Andúril"], answer: 3, fact: "Andúril is reforged from the shards of Narsil and becomes Aragorn’s sword.", legacyIndex: 7 },
  { id: "wildcard-utrecht", category: "wildcard", difficulty: "Expert", question: "Which 1713 treaty helped bring the War of the Spanish Succession to an end?", options: ["Treaty of Westphalia", "Treaty of Paris", "Treaty of Utrecht", "Treaty of Tordesillas"], answer: 2, fact: "The Peace of Utrecht was a series of treaties signed from 1713 that helped end the War of the Spanish Succession.", legacyIndex: 9 },
];

const STORAGE_KEY = "tenup-phase2";
const LEGACY_PROGRESS_KEY = "tenup-demo";
const LEGACY_HISTORY_KEY = "tenup-history";
const CATEGORY_BY_ID = new Map(CATEGORIES.map((category) => [category.id, category]));
const QUESTION_BY_ID = new Map(QUESTIONS.map((question) => [question.id, question]));
const DAILY_ORDER = ["geo-kyoto", "film-central-perk", "food-hummus", "sports-basketball", "music-queen", "history-titanic", "general-piano", "science-jupiter", "pop-anduril", "wildcard-utrecht"];
const DIFFICULTY_ORDER = { Easy: 0, Medium: 1, Hard: 2, Expert: 3 };
const screen = document.querySelector("#app");
let currentRoute = "home";
let activeMode = "daily";
let reviewOpen = false;
let audioContext = null;
let storageAvailable = true;

function todayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidAnswer(value) {
  return Number.isInteger(value) && value >= 0 && value <= 3;
}

function validateAnswers(answers) {
  return Array.isArray(answers) && answers.length === QUESTIONS.length && answers.every((answer) => answer === null || isValidAnswer(answer));
}

function blankAnswers() {
  return Array(QUESTIONS.length).fill(null);
}

function shuffle(values) {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function practiceQuestionOrder() {
  return ["Easy", "Medium", "Hard", "Expert"].flatMap((difficulty) =>
    shuffle(QUESTIONS.filter((question) => question.difficulty === difficulty).map((question) => question.id)),
  );
}

function completedCount(answers) {
  return answers.filter((answer) => answer !== null).length;
}

function findNextQuestion(answers, after = -1) {
  return answers.findIndex((answer, index) => index > after && answer === null);
}

function validateChallenge(questionIds) {
  if (!Array.isArray(questionIds) || questionIds.length !== 10 || new Set(questionIds).size !== 10) return false;
  const selected = questionIds.map((id) => QUESTION_BY_ID.get(id));
  if (selected.some((question) => !question)) return false;
  if (new Set(selected.map((question) => question.category)).size !== 10) return false;
  const counts = selected.reduce((result, question) => {
    result[question.difficulty] = (result[question.difficulty] || 0) + 1;
    return result;
  }, {});
  const correctDistribution = counts.Easy === 3 && counts.Medium === 4 && counts.Hard === 2 && counts.Expert === 1;
  const increasingDifficulty = selected.every((question, index) => index === 0 || DIFFICULTY_ORDER[question.difficulty] >= DIFFICULTY_ORDER[selected[index - 1].difficulty]);
  return correctDistribution && increasingDifficulty;
}

function makeEmptyState() {
  return { version: 2, attempts: [], activeGames: { daily: null, practice: null }, soundEnabled: false };
}

function sanitizeAttempt(attempt) {
  if (!attempt || typeof attempt !== "object" || !Number.isInteger(attempt.score) || attempt.score < 0 || attempt.score > 10) return null;
  const isLegacy = attempt.mode === "legacy";
  const date = typeof attempt.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(attempt.date) ? attempt.date : null;
  const questionIds = Array.isArray(attempt.questionIds) && attempt.questionIds.every((id) => QUESTION_BY_ID.has(id)) ? attempt.questionIds : null;
  const answers = validateAnswers(attempt.answers) ? attempt.answers : null;
  return {
    id: typeof attempt.id === "string" ? attempt.id.slice(0, 80) : `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    score: attempt.score,
    mode: ["daily", "practice", "legacy"].includes(attempt.mode) ? attempt.mode : "legacy",
    date,
    durationSeconds: Number.isFinite(attempt.durationSeconds) && attempt.durationSeconds >= 0 ? Math.min(86400, Math.round(attempt.durationSeconds)) : null,
    completedAt: Number.isFinite(attempt.completedAt) ? attempt.completedAt : null,
    questionIds: questionIds && questionIds.length === 10 ? questionIds : null,
    answers: questionIds && questionIds.length === 10 && answers ? answers : null,
    isLegacy,
  };
}

function sanitizeActiveGame(game, mode) {
  if (!game || typeof game !== "object" || !validateAnswers(game.answers) || !validateChallenge(game.questionIds)) return null;
  const date = typeof game.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(game.date) ? game.date : todayKey();
  const index = Number.isInteger(game.index) && game.index >= 0 && game.index < 10 ? game.index : Math.max(0, findNextQuestion(game.answers));
  const validOptionOrders = Array.isArray(game.optionOrders) && game.optionOrders.length === 10 && game.optionOrders.every((order) => Array.isArray(order) && order.length === 4 && new Set(order).size === 4 && order.every(isValidAnswer));
  const optionOrders = validOptionOrders ? game.optionOrders : game.questionIds.map(() => [0, 1, 2, 3]);
  return {
    id: typeof game.id === "string" ? game.id.slice(0, 80) : `game-${Date.now()}`,
    mode,
    date,
    questionIds: game.questionIds,
    optionOrders,
    answers: game.answers,
    index,
    startedAt: Number.isFinite(game.startedAt) ? game.startedAt : Date.now(),
  };
}

function migrateLegacyState() {
  const state = makeEmptyState();
  try {
    const oldHistory = JSON.parse(localStorage.getItem(LEGACY_HISTORY_KEY) || "[]");
    if (Array.isArray(oldHistory)) {
      state.attempts = oldHistory.slice(-500).filter((score) => Number.isInteger(score) && score >= 0 && score <= 10).map((score, index) => ({
        id: `legacy-${index}-${score}`,
        score,
        mode: "legacy",
        date: null,
        durationSeconds: null,
        completedAt: null,
        questionIds: null,
        answers: null,
        isLegacy: true,
      }));
    }
  } catch {}
  try {
    const oldAnswers = JSON.parse(localStorage.getItem(LEGACY_PROGRESS_KEY) || "[]");
    if (Array.isArray(oldAnswers) && oldAnswers.length > 0 && oldAnswers.length <= 10 && oldAnswers.every(isValidAnswer)) {
      const answersById = new Map();
      for (const question of QUESTIONS) {
        if (question.legacyIndex < oldAnswers.length) answersById.set(question.id, oldAnswers[question.legacyIndex]);
      }
      const migratedAnswers = DAILY_ORDER.map((id) => answersById.has(id) ? answersById.get(id) : null);
      const nextIndex = findNextQuestion(migratedAnswers);
      state.activeGames.daily = {
        id: `migrated-${Date.now()}`,
        mode: "daily",
        date: todayKey(),
        questionIds: DAILY_ORDER,
        optionOrders: DAILY_ORDER.map(() => [0, 1, 2, 3]),
        answers: migratedAnswers,
        index: nextIndex === -1 ? 9 : nextIndex,
        startedAt: Date.now(),
      };
    }
  } catch {}
  return state;
}

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return migrateLegacyState();
    const parsed = JSON.parse(stored);
    if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.attempts)) return makeEmptyState();
    return {
      version: 2,
      attempts: parsed.attempts.slice(-500).map(sanitizeAttempt).filter(Boolean),
      activeGames: {
        daily: sanitizeActiveGame(parsed.activeGames?.daily, "daily"),
        practice: sanitizeActiveGame(parsed.activeGames?.practice, "practice"),
      },
      soundEnabled: parsed.soundEnabled === true,
    };
  } catch {
    storageAvailable = false;
    return makeEmptyState();
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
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

function getGameQuestions(game) {
  if (!game || !validateChallenge(game.questionIds)) return [];
  return game.questionIds.map((id) => QUESTION_BY_ID.get(id));
}

function scoreAnswers(questionIds, answers) {
  return questionIds.reduce((score, id, index) => {
    const question = QUESTION_BY_ID.get(id);
    return score + (question && answers[index] === question.answer ? 1 : 0);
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
  const today = new Date(`${todayKey()}T12:00:00`);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  let current = 0;
  const lastActive = daySet.has(todayKey(today)) ? today : daySet.has(todayKey(yesterday)) ? yesterday : null;
  if (lastActive) {
    const cursor = new Date(lastActive);
    while (daySet.has(todayKey(cursor))) {
      current += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
  }
  let longest = 0;
  let run = 0;
  let previous = null;
  for (const day of days) {
    const date = new Date(`${day}T12:00:00`);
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
  const game = state.activeGames.daily;
  return game && game.date === todayKey() ? game : null;
}

function activeGameFor(mode) {
  if (mode === "daily") return todayDailyGame();
  return state.activeGames.practice;
}

function startGame(mode) {
  const existing = activeGameFor(mode);
  if (existing) {
    activeMode = mode;
    currentRoute = "game";
    render();
    return;
  }
  const questionIds = mode === "daily" ? [...DAILY_ORDER] : practiceQuestionOrder();
  const optionOrders = mode === "daily" ? questionIds.map(() => [0, 1, 2, 3]) : questionIds.map(() => shuffle([0, 1, 2, 3]));
  const answers = blankAnswers();
  activeMode = mode;
  state.activeGames[mode] = {
    id: `game-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    mode,
    date: todayKey(),
    questionIds,
    optionOrders,
    answers,
    index: 0,
    startedAt: Date.now(),
  };
  saveState();
  currentRoute = "game";
  render();
}

function completeGame(game) {
  if (!game || !validateChallenge(game.questionIds) || completedCount(game.answers) !== 10) return;
  const score = scoreAnswers(game.questionIds, game.answers);
  const completedAt = Date.now();
  const durationSeconds = Math.max(0, Math.round((completedAt - game.startedAt) / 1000));
  const attempt = {
    id: `attempt-${completedAt}-${Math.random().toString(36).slice(2, 8)}`,
    score,
    mode: game.mode,
    date: todayKey(),
    durationSeconds,
    completedAt,
    questionIds: [...game.questionIds],
    answers: [...game.answers],
    isLegacy: false,
  };
  state.attempts.push(attempt);
  state.attempts = state.attempts.slice(-500);
  state.activeGames[game.mode] = null;
  saveState();
  currentRoute = "results";
  render(attempt.id);
}

function currentAttempt() {
  return state.attempts[state.attempts.length - 1] || null;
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
  const isChallenge = new URL(window.location.href).searchParams.get("challenge") === "001";
  const buttonLabel = game ? "Continue today’s Ten" : isChallenge ? "Play the challenged Ten" : dailyAttempts().some((attempt) => attempt.date === todayKey()) ? "Play today’s Ten again" : "Play Today’s Ten";
  const storageMessage = storageAvailable ? "Your progress saves on this device." : "Progress can’t be saved in this browser right now.";
  return `<section class="page home-page">
    <div class="hero">
      <div class="hero-kicker">${isChallenge ? "A FRIEND CHALLENGED YOU · ROUND #001" : "A SAMPLE DAILY CHALLENGE · ROUND #001"}</div>
      <h1>Think you can get</h1>
      <span class="hero-score">10/10?</span>
      <p class="hero-copy">10 questions. 10 categories. Every day.</p>
      <button class="play-button" type="button" data-action="start-daily">${logoArrow()}<span>${buttonLabel}</span></button>
      <p class="hero-meta">Free to play <span>·</span> No sign-up <span>·</span> 3 minutes</p>
      <p class="storage-note">${storageMessage}</p>
    </div>
    <section aria-labelledby="category-heading">
      <div class="section-heading"><h2 id="category-heading">Ten rounds. One big finish.</h2><p>Pick your kind of trivia</p></div>
      <div class="category-grid">${CATEGORIES.map((category, index) => `<article class="category-tile" style="--category:${category.color}">${iconMarkup(category)}<div><div class="category-name">${category.name}</div><div class="category-round">Round ${String(index + 1).padStart(2, "0")}</div></div></article>`).join("")}</div>
    </section>
    <p class="page-footer">Sample questions are not independently fact-checked. Daily rotation and global rankings are not live yet; scores and stats stay on this device.</p>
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
    return `<button class="answer-button ${stateClass}" type="button" data-action="answer" data-answer="${choiceIndex}" ${locked ? "disabled" : ""} aria-pressed="${selected === optionIndex}"><span class="answer-letter">${String.fromCharCode(65 + choiceIndex)}</span><span>${escapeHtml(question.options[optionIndex])}</span></button>`;
  }).join("");
  const feedback = locked ? `<div class="feedback" role="status"><div class="feedback-head ${selected === question.answer ? "is-correct" : "is-wrong"}">${selected === question.answer ? "Correct. Nice one." : `Not quite. The answer is ${escapeHtml(question.options[question.answer])}.`}</div><p>${escapeHtml(question.fact)}</p></div><button class="next-button" type="button" data-action="next-question">${isLast ? "See your results" : "Next question"} <span aria-hidden="true">→</span></button>` : "";
  const modeLabel = game.mode === "daily" ? "TODAY’S SAMPLE TEN" : "PRACTICE ROUND";
  return `<section class="page game-page" aria-labelledby="question-title">
    <div class="game-topline"><span>Question ${index + 1} of 10 <span class="screen-reader-only">· ${modeLabel}</span></span><span class="score-label">Score ${currentScore}/10</span></div>
    ${progressMarkup(game, questions, index)}
    <article class="panel question-card" style="--category:${category.color}">
      <div class="question-meta"><div class="question-category">${iconMarkup(category)}<span>${category.name}</span></div><span class="difficulty">${question.difficulty}</span></div>
      <h1 class="question-title" id="question-title">${escapeHtml(question.question)}</h1>
    </article>
    <div class="answers" role="group" aria-label="Answer choices">${choices}</div>
    ${feedback}
  </section>`;
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "—";
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function resultCopy(score, mode) {
  const prefix = mode === "daily" ? "You finished today’s Ten." : "Practice round complete.";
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
    return `<article class="review-item"><div class="review-item-top">${iconMarkup(category)}<span>${category.name}</span><span class="review-result ${correct ? "is-correct" : "is-wrong"}">${correct ? "Correct" : "Missed"}</span></div><h3>${escapeHtml(question.question)}</h3><p>Your answer: ${escapeHtml(question.options[selected] ?? "No answer recorded")} · Correct answer: ${escapeHtml(question.options[question.answer])}<br>${escapeHtml(question.fact)}</p></article>`;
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
      <div class="results-overline">${attempt.mode === "daily" ? "TENUP #001 · DAILY SAMPLE" : "TENUP · PRACTICE ROUND"}</div>
      <h1 class="results-title" id="results-title">${copy.title}</h1>
      <p class="results-subtitle">${copy.message}</p>
      <div class="score-ring" style="--score-angle:${attempt.score * 36}deg" role="img" aria-label="Final score ${attempt.score} out of 10"><div class="score-number">${attempt.score}<span>OUT OF 10</span></div></div>
      <div class="result-tiles" aria-label="${attempt.score} correct answers out of 10">${resultTilesMarkup}</div>
      <div class="result-stats"><div class="result-stat"><strong>${timeLabel}</strong><span>Time</span></div><div class="result-stat"><strong>${best}/10</strong><span>Personal best</span></div><div class="result-stat"><strong>${dailyStreakLabel}</strong><span>Daily streak</span></div></div>
      <div class="result-actions"><button class="action-button primary-action" type="button" data-action="share-results">Share results</button><button class="action-button" type="button" data-action="challenge-friend">Challenge a friend</button><button class="action-button" type="button" data-action="download-card">Save result card</button><button class="action-button" type="button" data-action="play-again">Play again</button></div>
      <p class="result-status" id="share-status" role="status" aria-live="polite"></p>
    </div>
    ${categoryBreakdown}
    <p class="page-footer">Your score is stored on this device only. There are no server-verified scores or public rankings in this version.</p>
  </section>`;
}

function calculateCategoryPerformance() {
  const stats = new Map(CATEGORIES.map((category) => [category.id, { total: 0, correct: 0 }]));
  for (const attempt of state.attempts) {
    if (!attempt.questionIds || !attempt.answers) continue;
    attempt.questionIds.forEach((id, index) => {
      const question = QUESTION_BY_ID.get(id);
      if (!question || attempt.answers[index] === null) return;
      const entry = stats.get(question.category);
      entry.total += 1;
      if (attempt.answers[index] === question.answer) entry.correct += 1;
    });
  }
  return stats;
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
    <div class="stats-header"><div><div class="section-kicker">Your local game history</div><h1 class="screen-title" id="stats-title">My Stats</h1><p>Your progress, from games you’ve actually played.</p></div></div>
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
    <p class="stats-disclaimer">Stats use locally saved activity on this device and can’t be used as verified global rankings. Clear this browser’s site data and the saved history will be removed.</p>
  </section>`;
}

function renderPractice() {
  const game = activeGameFor("practice");
  return `<section class="page" aria-labelledby="practice-title"><div class="page-intro"><div class="section-kicker">No streak pressure</div><h1 class="screen-title" id="practice-title">Practice</h1><p>Take another run through all ten categories. Category and answer order can change; the difficulty steadily climbs. Practice won’t affect your daily streak.</p></div><div class="panel practice-actions"><button class="play-button" type="button" data-action="${game ? "continue-practice" : "start-practice"}">${logoArrow()}<span>${game ? "Continue practice" : "Start a practice round"}</span></button><div class="practice-callout">Same sample set · shuffled within difficulty · saved on this device</div>${game ? '<button class="action-button review-button" type="button" data-action="restart-practice">Start a fresh practice round</button>' : ""}</div></section>`;
}

function renderRankings() {
  return `<section class="page" aria-labelledby="rankings-title"><div class="page-intro"><div class="section-kicker">A fair game comes first</div><h1 class="screen-title" id="rankings-title">Rankings</h1><p>For a leaderboard to mean anything, scores need to be verified fairly.</p></div><div class="panel rankings-card"><div class="rankings-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0ZM7 7H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4"/></svg></div><h2>Global rankings aren’t live yet.</h2><p>This sample version stores scores in your browser. There’s no server-side score verification or real player dataset, so publishing a leaderboard would be misleading.</p><div class="rankings-note">Rankings will need a trusted question service, secure score validation, and shared player storage.</div></div></section>`;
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
  const heading = attempt.mode === "daily" ? "TenUp #001" : "TenUp · Practice";
  const prompt = challenge ? "Think you can beat me?" : "Think you can get 10/10?";
  const link = `${window.location.origin}${window.location.pathname}${challenge ? "?challenge=001" : ""}`;
  return `${heading}\n\n${attempt.score}/10\n\n${rows}\n\n${prompt}\n${link}`;
}

async function shareResult(challenge = false) {
  const attempt = currentAttempt();
  if (!attempt) return;
  const text = sharePayload(attempt, challenge);
  try {
    if (navigator.share) {
      await navigator.share({ title: "TenUp results", text, url: `${window.location.origin}${window.location.pathname}${challenge ? "?challenge=001" : ""}` });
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
  context.fillText(attempt.mode === "daily" ? "DAILY SAMPLE · #001" : "PRACTICE ROUND", 70, 130);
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

function handleAnswer(choice) {
  const game = currentRoute === "game" ? activeGameFor(activeMode) : null;
  if (!game || !Number.isInteger(choice) || choice < 0 || choice > 3 || game.answers[game.index] !== null) return;
  const question = QUESTION_BY_ID.get(game.questionIds[game.index]);
  if (!question) return;
  const optionIndex = game.optionOrders?.[game.index]?.[choice] ?? choice;
  game.answers[game.index] = optionIndex;
  saveState();
  playSound(optionIndex === question.answer);
  render();
}

function handleClick(event) {
  const target = event.target.closest("[data-action], [data-route]");
  if (!target) return;
  if (target.dataset.route) {
    currentRoute = target.dataset.route;
    reviewOpen = false;
    if (currentRoute === "game" && !state.activeGames.daily && !state.activeGames.practice) currentRoute = "home";
    render();
    document.querySelector("#main-content").focus({ preventScroll: true });
    return;
  }
  const action = target.dataset.action;
  if (action === "toggle-sound") toggleSound();
  else if (action === "start-daily") startGame("daily");
  else if (action === "start-practice") startGame("practice");
  else if (action === "restart-practice") {
    state.activeGames.practice = null;
    saveState();
    startGame("practice");
  } else if (action === "continue-practice") {
    activeMode = "practice";
    currentRoute = "game";
    render();
  } else if (action === "answer") handleAnswer(Number(target.dataset.answer));
  else if (action === "next-question") {
    const game = activeGameFor(activeMode);
    if (!game) return;
    const nextIndex = findNextQuestion(game.answers, game.index);
    if (nextIndex === -1) completeGame(game);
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
  if (!validateChallenge(DAILY_ORDER)) throw new Error("The TenUp daily round must use ten unique categories and the required difficulty distribution.");
  document.addEventListener("click", handleClick);
  document.addEventListener("keydown", handleAnswerKeys);
  if (state.activeGames.daily && state.activeGames.daily.date !== todayKey()) state.activeGames.daily = null;
  saveState();
  const url = new URL(window.location.href);
  if (url.searchParams.has("challenge")) currentRoute = "home";
  else if (todayDailyGame()) {
    activeMode = "daily";
    currentRoute = "game";
  } else if (state.activeGames.practice) {
    activeMode = "practice";
    currentRoute = "practice";
  }
  render();
}

initialise();
