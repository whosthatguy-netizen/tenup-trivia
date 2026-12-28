"use strict";

// Daily Ten archive: server-rendered, crawlable pages for PAST daily games only.
// Pure helpers live here so they can be tested without a database.

const { balancedOptionOrders } = require("./option-order");

const SITE = "https://www.tenuptrivia.com";
const QUESTIONS_PER_DAY = 10;
const LETTERS = ["A", "B", "C", "D"];

const CATEGORY_LABELS = {
  geography: "Geography",
  movies: "Movies",
  music: "Music",
  sports: "Sports",
  history: "History",
  science: "Science",
  food: "Food",
  pop: "Pop culture",
  general: "General knowledge",
  wildcard: "Wildcard",
};

// Bonus quiz pages that match each Daily Ten category (all existing static pages).
const CATEGORY_QUIZZES = {
  geography: [["/geography-quiz", "World geography quiz"], ["/world-capitals-quiz", "World capitals quiz"], ["/world-flags-quiz", "World flags quiz"]],
  movies: [["/movie-trivia", "Movie trivia quiz"]],
  music: [["/music-trivia", "Music trivia quiz"]],
  sports: [["/sports-trivia", "Sports trivia quiz"], ["/baseball-trivia-quiz", "Baseball trivia quiz"], ["/olympics-trivia-quiz", "Olympics trivia quiz"]],
  history: [["/history-quiz", "World history quiz"], ["/american-history-quiz", "US history quiz"]],
  science: [["/science-quiz", "Science basics quiz"], ["/space-trivia-quiz", "Space and astronomy quiz"]],
  food: [["/food-trivia", "World cuisine trivia quiz"], ["/food-trivia-quiz", "Cooking and kitchen trivia quiz"]],
  pop: [["/pop-culture-trivia", "Pop culture trivia quiz"], ["/tv-trivia-quiz", "TV show trivia quiz"]],
  general: [["/general-knowledge-quiz", "Everyday knowledge quiz"], ["/general-knowledge-trivia", "General knowledge trivia questions"]],
  wildcard: [["/wildcard-trivia", "Wildcard trivia quiz"]],
};

// Asset versions follow the same content-hash scheme as the static pages (see tests/stale-assets).
// Falls back to unversioned URLs if the files are not bundled with the function.
function assetVersion(file) {
  try {
    return "?v=" + require("node:crypto").createHash("sha256").update(require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "..", file))).digest("hex").slice(0, 10);
  } catch {
    return "";
  }
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isIsoDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const date = new Date(value + "T12:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function addDays(date, count) {
  const result = new Date(date + "T12:00:00.000Z");
  result.setUTCDate(result.getUTCDate() + count);
  return result.toISOString().slice(0, 10);
}

function formatLongDate(date) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" })
    .format(new Date(date + "T12:00:00.000Z"));
}

function formatShortDate(date) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" })
    .format(new Date(date + "T12:00:00.000Z"));
}

function formatMonth(month) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" })
    .format(new Date(month + "-01T12:00:00.000Z"));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jsonLd(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

function archivePath(date) {
  return "/archive/" + date;
}

function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// A question is complete when it has a prompt, exactly four distinct non-empty options,
// a valid correct index and a learning explanation.
function isCompleteQuestion(question) {
  if (!question || !nonEmpty(question.prompt) || !nonEmpty(question.explanation)) return false;
  if (!Array.isArray(question.options) || question.options.length !== 4 || !question.options.every(nonEmpty)) return false;
  if (new Set(question.options.map((option) => option.trim().toLowerCase())).size !== 4) return false;
  const correct = Number(question.correct_index);
  return Number.isInteger(correct) && correct >= 0 && correct <= 3;
}

// Only safe, same-site or https image URLs are rendered.
function safeImageUrl(value) {
  if (!nonEmpty(value)) return null;
  const url = value.trim();
  if (/^\/(?!\/)[^\s"'<>]*$/.test(url) || /^https:\/\/[^\s"'<>]+$/.test(url)) return url;
  return null;
}

function safeSourceUrl(value) {
  return nonEmpty(value) && /^https:\/\/[^\s"'<>]+$/.test(value.trim()) ? value.trim() : null;
}

// Builds the list of archive-eligible days from database rows.
// challenges: [{ id, challenge_date, status }], links: [{ challenge_id, question_id, slot }],
// questions: rows from tenup_questions. today: YYYY-MM-DD in America/New_York.
// A day qualifies only if it is strictly before today, published, and has exactly the ten
// slots 1..10 filled with complete questions.
function buildArchiveDays({ challenges, links, questions, today }) {
  const questionById = new Map((questions || []).map((question) => [question.id, question]));
  const linksByChallenge = new Map();
  for (const link of links || []) {
    if (!linksByChallenge.has(link.challenge_id)) linksByChallenge.set(link.challenge_id, []);
    linksByChallenge.get(link.challenge_id).push(link);
  }
  const days = [];
  for (const challenge of challenges || []) {
    const date = String(challenge.challenge_date || "").slice(0, 10);
    if (!isIsoDate(date) || !(date < today)) continue;
    if (challenge.status !== "published") continue;
    const rows = (linksByChallenge.get(challenge.id) || []).slice().sort((a, b) => a.slot - b.slot);
    if (rows.length !== QUESTIONS_PER_DAY) continue;
    const slots = new Set(rows.map((row) => Number(row.slot)));
    if (slots.size !== QUESTIONS_PER_DAY) continue;
    const dayQuestions = rows.map((row) => questionById.get(row.question_id));
    if (!dayQuestions.every(isCompleteQuestion)) continue;
    if (new Set(dayQuestions.map((question) => question.id)).size !== QUESTIONS_PER_DAY) continue;
    days.push({
      date,
      id: challenge.id,
      questions: dayQuestions.map((question, index) => ({ ...question, slot: Number(rows[index].slot) })),
    });
  }
  days.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // Apply the same balanced A–D display order the live game used for that day.
  for (const day of days) {
    const correctById = new Map(day.questions.map((question) => [question.id, Number(question.correct_index)]));
    const seed = "daily:" + day.date + ":" + day.id + ":" + day.questions.map((question) => question.id).join(",");
    const orders = balancedOptionOrders(day.questions, correctById, seed);
    day.questions = day.questions.map((question, index) => {
      const order = orders ? orders[index] : [0, 1, 2, 3];
      const options = order.map((storedIndex) => question.options[storedIndex]);
      return { ...question, displayOptions: options, displayCorrect: order.indexOf(Number(question.correct_index)) };
    });
  }
  return days;
}

function categoryLabel(category) {
  return CATEGORY_LABELS[category] || String(category || "").replace(/^\w/, (c) => c.toUpperCase());
}

function dayCategories(day) {
  const seen = [];
  for (const question of day.questions) if (question.category && !seen.includes(question.category)) seen.push(question.category);
  return seen;
}

function layout({ title, description, canonical, robots, structuredData, body, ads = true }) {
  return "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n" +
    "<title>" + escapeHtml(title) + "</title>\n" +
    "<meta name=\"description\" content=\"" + escapeHtml(description) + "\">\n" +
    "<meta name=\"robots\" content=\"" + (robots || "index, follow, max-image-preview:large") + "\">\n" +
    (canonical ? "<link rel=\"canonical\" href=\"" + canonical + "\">\n<meta property=\"og:url\" content=\"" + canonical + "\">\n" : "") +
    "<meta property=\"og:title\" content=\"" + escapeHtml(title) + "\">\n" +
    "<meta property=\"og:description\" content=\"" + escapeHtml(description) + "\">\n" +
    "<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:site_name\" content=\"TenUp\">\n" +
    "<meta property=\"og:image\" content=\"" + SITE + "/og-image.png\">\n<meta property=\"og:image:width\" content=\"1200\">\n<meta property=\"og:image:height\" content=\"630\">\n" +
    "<meta name=\"twitter:card\" content=\"summary_large_image\">\n<meta name=\"twitter:image\" content=\"" + SITE + "/og-image.png\">\n" +
    "<link rel=\"icon\" href=\"/favicon.ico\" sizes=\"48x48\">\n<link rel=\"icon\" href=\"/icon.svg\" type=\"image/svg+xml\">\n" +
    "<link rel=\"stylesheet\" href=\"/styles.css" + assetVersion("styles.css") + "\">\n<link rel=\"stylesheet\" href=\"/quiz-library.css" + assetVersion("quiz-library.css") + "\">\n" +
    "<script type=\"module\" src=\"/analytics.js" + assetVersion("analytics.js") + "\"><\/script>\n" +
    (structuredData ? "<script type=\"application/ld+json\">" + jsonLd(structuredData) + "<\/script>\n" : "") +
    (ads ? "<script async src=\"https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4528292128115826\" crossorigin=\"anonymous\"></script>\n" : "") +
    "</head>\n<body>\n<div class=\"site-shell\">\n<header class=\"topbar\">\n<a class=\"brand\" href=\"/\" aria-label=\"TenUp home\"><span class=\"brand-word\">Ten<span>Up</span></span></a>\n" +
    "<nav class=\"topnav\" aria-label=\"Main\"><a href=\"/\">Home</a><a href=\"/archive\">Daily archive</a><a href=\"/trivia\">Trivia library</a><a href=\"/trivia-night\">Trivia night</a></nav>\n</header>\n" +
    "<main class=\"page seo-page\">\n" + body + "\n</main>\n" +
    "<footer class=\"seo-footer\"><nav aria-label=\"Site information\"><a href=\"/\">Home</a> · <a href=\"/archive\">Daily archive</a> · <a href=\"/trivia\">Trivia library</a> · <a href=\"/trivia-study-guide\">Study guide</a> · <a href=\"/trivia-night\">Trivia night</a> · <a href=\"/embed-trivia\">Embed a quiz</a> · <a href=\"/how-to-play\">How to play</a> · <a href=\"/about\">About</a> · <a href=\"/editorial-policy\">Editorial policy</a> · <a href=\"/contact\">Contact</a> · <a href=\"/privacy\">Privacy</a> · <a href=\"/terms\">Terms</a></nav><p>© 2026 TenUp · Free daily trivia and quizzes</p></footer>\n" +
    "</div>\n</body>\n</html>\n";
}

function renderQuestion(question, index) {
  const options = question.displayOptions.map((option, position) =>
    "<li>" + escapeHtml(option) + "</li>").join("");
  const image = safeImageUrl(question.image_url);
  const source = safeSourceUrl(question.source_url);
  const answer = question.displayOptions[question.displayCorrect];
  return "<section class=\"library-question archive-question\" id=\"q" + (index + 1) + "\">\n" +
    "<p class=\"archive-meta\">" + escapeHtml(categoryLabel(question.category)) + (question.difficulty ? " · " + escapeHtml(String(question.difficulty).replace(/^\w/, (c) => c.toUpperCase())) : "") + "</p>\n" +
    "<h2>" + (index + 1) + ". " + escapeHtml(question.prompt) + "</h2>\n" +
    (image ? "<figure class=\"question-media\"><img class=\"question-image\" src=\"" + escapeHtml(image) + "\" alt=\"" + escapeHtml(question.image_alt || "") + "\" loading=\"lazy\" decoding=\"async\"></figure>\n" : "") +
    "<ol class=\"archive-options\" type=\"A\">" + options + "</ol>\n" +
    "<details><summary>Show the answer and explanation</summary>\n" +
    "<p><strong>Answer: " + LETTERS[question.displayCorrect] + ". " + escapeHtml(answer) + "</strong></p>\n" +
    "<p>" + escapeHtml(question.explanation) + "</p>\n" +
    (source ? "<a href=\"" + escapeHtml(source) + "\" rel=\"noopener noreferrer\">Read the source</a>\n" : "") +
    "</details>\n</section>";
}

function relatedLinks(day) {
  const links = [];
  for (const category of dayCategories(day)) {
    for (const [href, label] of CATEGORY_QUIZZES[category] || []) {
      if (!links.some(([existing]) => existing === href)) links.push([href, label]);
    }
  }
  return links.slice(0, 8);
}

function renderDayPage(day, days) {
  const index = days.findIndex((entry) => entry.date === day.date);
  const previous = index > 0 ? days[index - 1] : null;
  const next = index >= 0 && index < days.length - 1 ? days[index + 1] : null;
  const longDate = formatLongDate(day.date);
  const shortDate = formatShortDate(day.date);
  const categories = dayCategories(day).map(categoryLabel);
  const canonical = SITE + archivePath(day.date);
  const title = "Daily Ten Answers for " + shortDate + " | TenUp";
  const description = "The 10 TenUp Daily Ten trivia questions from " + shortDate + ", with every answer choice, the correct answers and explanations. Then play today's game.";
  const pictureCount = day.questions.filter((question) => safeImageUrl(question.image_url)).length;

  const quiz = {
    "@type": "Quiz",
    name: "TenUp Daily Ten – " + shortDate,
    url: canonical,
    description,
    inLanguage: "en",
    educationalLevel: "General audience",
    isAccessibleForFree: true,
    datePublished: day.date,
    provider: { "@type": "Organization", name: "TenUp", url: SITE + "/" },
    hasPart: day.questions.map((question, position) => ({
      "@type": "Question",
      position: position + 1,
      eduQuestionType: "Multiple choice",
      text: question.prompt,
      acceptedAnswer: { "@type": "Answer", text: question.displayOptions[question.displayCorrect] },
      suggestedAnswer: question.displayOptions.filter((_, i) => i !== question.displayCorrect).map((option) => ({ "@type": "Answer", text: option })),
    })),
  };
  const breadcrumbs = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Daily Ten archive", item: SITE + "/archive" },
      { "@type": "ListItem", position: 3, name: "Daily Ten – " + shortDate, item: canonical },
    ],
  };

  const nav = "<nav class=\"archive-nav\" aria-label=\"Archive navigation\">" +
    (previous ? "<a rel=\"prev\" href=\"" + archivePath(previous.date) + "\">← " + escapeHtml(formatShortDate(previous.date)) + "</a>" : "<span></span>") +
    "<a href=\"/archive\">All past games</a>" +
    (next ? "<a rel=\"next\" href=\"" + archivePath(next.date) + "\">" + escapeHtml(formatShortDate(next.date)) + " →</a>" : "<span></span>") +
    "</nav>";

  const related = relatedLinks(day);
  const body =
    "<nav aria-label=\"Breadcrumb\"><p><a href=\"/\">Home</a> / <a href=\"/archive\">Daily Ten archive</a> / " + escapeHtml(shortDate) + "</p></nav>\n" +
    "<h1>Daily Ten answers: " + escapeHtml(longDate) + "</h1>\n" +
    "<p>These are the ten questions from the TenUp Daily Ten played on " + escapeHtml(longDate) + ". The round covered " + escapeHtml(categories.join(", ").replace(/, ([^,]*)$/, " and $1")) +
    (pictureCount ? ", and " + (pictureCount === 1 ? "one question included a picture" : pictureCount + " questions included pictures") : "") +
    ". Try each question first, then open “Show the answer and explanation” to check yourself and learn a little more.</p>\n" +
    "<p><a class=\"seo-cta\" href=\"/\">Play today’s Daily Ten</a></p>\n" +
    day.questions.map(renderQuestion).join("\n") + "\n" +
    "<p><a class=\"seo-cta\" href=\"/\">Play today’s Daily Ten</a> · <a href=\"/archive\">Browse the Daily Ten archive</a></p>\n" +
    nav + "\n" +
    (related.length ? "<h2>More quizzes on these topics</h2>\n<div class=\"explore-grid\">" + related.map(([href, label]) => "<a href=\"" + href + "\">" + escapeHtml(label) + "</a>").join("") + "</div>\n" : "") +
    "<p><a href=\"/trivia\">Browse all trivia quizzes</a> · <a href=\"/how-to-play\">How to play</a></p>";

  return layout({ title, description, canonical, structuredData: { "@context": "https://schema.org", "@graph": [breadcrumbs, quiz] }, body });
}

function renderHubPage(days) {
  const canonical = SITE + "/archive";
  const title = "Daily Ten Archive: Past Trivia Questions & Answers | TenUp";
  const description = "Browse past TenUp Daily Ten games by date. Each archived day shows all 10 trivia questions, the answer choices, the correct answers and explanations.";
  const byMonth = new Map();
  for (const day of days.slice().reverse()) {
    const month = day.date.slice(0, 7);
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month).push(day);
  }
  const months = [...byMonth.entries()].map(([month, monthDays]) =>
    "<section class=\"archive-month\"><h2>" + escapeHtml(formatMonth(month)) + "</h2>\n<ul class=\"archive-list\">" +
    monthDays.map((day) => "<li><a href=\"" + archivePath(day.date) + "\">Daily Ten – " + escapeHtml(formatLongDate(day.date)) + "</a></li>").join("") +
    "</ul></section>").join("\n");
  const latest = days.length ? days[days.length - 1] : null;
  const body =
    "<nav aria-label=\"Breadcrumb\"><p><a href=\"/\">Home</a> / Daily Ten archive</p></nav>\n" +
    "<h1>Daily Ten archive: past trivia questions and answers</h1>\n" +
    "<p>Missed a day, or want to see how you would have done? The Daily Ten archive collects past TenUp daily trivia games. Each archived day lists all ten questions with their answer choices, and you can reveal the correct answer and a short explanation for every question.</p>\n" +
    "<p>Only games that have already been played are added here. Today’s game is never listed, so the archive never spoils the current Daily Ten. A new day joins the archive after midnight Eastern Time.</p>\n" +
    "<p><a class=\"seo-cta\" href=\"/\">Play today’s Daily Ten</a>" + (latest ? " · <a href=\"" + archivePath(latest.date) + "\">See the most recent archived game</a>" : "") + "</p>\n" +
    (days.length ? months : "<p>No past games are available yet. Check back tomorrow.</p>") + "\n" +
    '<h2>Browse trivia by topic</h2><div class="explore-grid"><a href="/world-war-2-trivia-quiz">World War II trivia quiz</a><a href="/tv-trivia-quiz">TV show trivia quiz</a><a href="/space-trivia-quiz">Space and astronomy quiz</a><a href="/history-quiz">History quizzes</a><a href="/science-quiz">Science quizzes</a><a href="/trivia-night">Printable trivia night pack</a></div>' +
    "<h2>Keep playing</h2>\n<p>Want more questions? Browse the <a href=\"/trivia\">trivia library</a>, test yourself with <a href=\"/general-knowledge-trivia\">general knowledge trivia questions</a>, or read the <a href=\"/trivia-study-guide\">trivia study guide</a>.</p>";
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
        { "@type": "ListItem", position: 2, name: "Daily Ten archive", item: canonical },
      ] },
      { "@type": "CollectionPage", name: title, url: canonical, description, inLanguage: "en",
        mainEntity: { "@type": "ItemList", numberOfItems: days.length, itemListElement: days.slice().reverse().map((day, position) => ({
          "@type": "ListItem", position: position + 1, name: "Daily Ten – " + formatShortDate(day.date), url: SITE + archivePath(day.date),
        })) } },
    ],
  };
  return layout({ title, description, canonical, structuredData, body });
}

function renderNotFoundPage() {
  const body =
    "<h1>That archived game isn’t available</h1>\n" +
    "<p>The Daily Ten archive only includes past games with a complete set of ten questions. Today’s game and future games are never shown here.</p>\n" +
    "<p><a class=\"seo-cta\" href=\"/\">Play today’s Daily Ten</a> · <a href=\"/archive\">Browse the Daily Ten archive</a></p>";
  return layout({ title: "Archived Game Not Found | TenUp", description: "This Daily Ten archive page is not available. Browse past TenUp daily trivia games or play today's Daily Ten.", robots: "noindex, follow", body, ads: false });
}

function renderSitemap(days) {
  const latest = days.length ? days[days.length - 1].date : null;
  // Archive pages received updated indexing metadata and topic links on this date.
  const templateUpdated = "2026-12-28";
  const modified = (date) => (date > templateUpdated ? date : templateUpdated);
  const urls = [{ loc: SITE + "/archive", lastmod: latest ? modified(addDays(latest, 1)) : null }]
    .concat(days.map((day) => ({ loc: SITE + archivePath(day.date), lastmod: modified(addDays(day.date, 1)) })));
  return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n" +
    urls.map((url) => "<url><loc>" + url.loc + "</loc>" + (url.lastmod ? "<lastmod>" + url.lastmod + "</lastmod>" : "") + "</url>").join("\n") +
    "\n</urlset>\n";
}

module.exports = {
  SITE,
  addDays,
  archivePath,
  buildArchiveDays,
  isCompleteQuestion,
  isIsoDate,
  renderDayPage,
  renderHubPage,
  renderNotFoundPage,
  renderSitemap,
};
