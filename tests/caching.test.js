'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

process.env.TENUP_PLAYER_COOKIE_SECRET = 'c'.repeat(48);
const serverLib = require('../api/_lib/server');
const { getPlayerId, hasValidPlayerCookie } = serverLib;

const CHALLENGE = '11111111-1111-4111-8111-111111111111';
const OTHER = '99999999-9999-4999-8999-999999999999';
const PLAYER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PLAYER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

// Minimal in-memory stand-in for the Supabase client that records every query.
function fakeSupabase(db) {
  const calls = [];
  const api = {
    calls,
    rpc(name, args) {
      calls.push(name);
      if (name === 'tenup_rate_limit') return Promise.resolve({ data: null, error: null });
      if (name === 'tenup_get_daily_challenge') return Promise.resolve({ data: db.challenge, error: null });
      if (name === 'tenup_get_stats') return Promise.resolve({ data: db.stats[args.p_player_id] || { daily: [], practice: [] }, error: null });
      if (name === 'tenup_get_category_stats') return Promise.resolve({ data: db.categoryStats[args.p_player_id] || {}, error: null });
      if (name === 'tenup_get_daily_state') return Promise.resolve({ data: db.dailyState[args.p_player_id] || null, error: null });
      if (name === 'tenup_get_practice_state') return Promise.resolve({ data: db.practiceState[args.p_session_id] || null, error: null });
      if (name === 'tenup_get_daily_result') return Promise.resolve({ data: { challengeId: CHALLENGE, score: 9 }, error: null });
      if (name === 'tenup_submit_daily_answer') return Promise.resolve({ data: { completed: true }, error: null });
      return Promise.resolve({ data: null, error: null });
    },
    from(table) {
      const q = { table, filters: {} };
      const builder = {
        select() { return builder; },
        eq(k, v) { q.filters[k] = v; return builder; },
        is() { return builder; },
        in() { calls.push(table); return Promise.resolve({ data: db.profiles, error: null }); },
        order() { return builder; },
        limit() { return builder; },
        maybeSingle() {
          calls.push(table);
          if (table === 'tenup_practice_sessions') return Promise.resolve({ data: db.practiceSession[q.filters.player_id] || null, error: null });
          const name = db.names[q.filters.player_id];
          return Promise.resolve({ data: name ? { display_name: name } : null, error: null });
        },
        then(resolve) {
          calls.push(table);
          const rows = db.attempts.filter((a) => a.challenge_id === q.filters.challenge_id);
          resolve({ data: rows, count: rows.length, error: null });
        },
        upsert() { calls.push(table + ':upsert'); return Promise.resolve({ data: null, error: null }); },
        delete() { calls.push(table + ':delete'); return { eq: () => Promise.resolve({ data: null, error: null }) }; },
      };
      return builder;
    },
  };
  return api;
}

function makeDb() {
  return {
    challenge: { id: CHALLENGE, questions: Array.from({ length: 10 }, (_, i) => ({ id: 'q' + i })) },
    stats: { [PLAYER_A]: { daily: [{ score: 7 }], practice: [] } },
    categoryStats: { [PLAYER_A]: { geography: { total: 3, correct: 2 } } },
    dailyState: { [PLAYER_A]: { id: OTHER, status: 'in_progress', answers: [] } },
    practiceSession: { [PLAYER_A]: { id: OTHER } },
    practiceState: { [OTHER]: { id: OTHER, questions: [] } },
    names: { [PLAYER_A]: 'Ann' },
    profiles: [{ player_id: PLAYER_A, display_name: 'Ann' }],
    attempts: [{ challenge_id: CHALLENGE, player_id: PLAYER_A, score: 9, completed_at: '2026-12-17T12:00:00Z', elapsed_seconds: 60 }],
  };
}

function cookieFor(playerId) {
  let cookie;
  const res = { setHeader: (k, v) => { cookie = v; } };
  // Round-trip through getPlayerId to obtain a correctly signed cookie for this id is not possible,
  // so sign directly the same way the server does.
  const crypto = require('node:crypto');
  const sig = crypto.createHmac('sha256', process.env.TENUP_PLAYER_COOKIE_SECRET).update(playerId).digest('base64url');
  void res;
  return 'tenup_player=' + playerId + '.' + sig;
}

async function call(handler, { method = 'GET', url = '/api/game?view=rankings', cookie, body } = {}) {
  const headers = { host: 'www.tenuptrivia.com' };
  if (cookie) headers.cookie = cookie;
  if (body) { headers['content-type'] = 'application/json'; headers['content-length'] = String(JSON.stringify(body).length); }
  const req = { method, url, headers, body, socket: { remoteAddress: '127.0.0.1' } };
  const out = { headers: {}, status: 0, body: '' };
  const res = { setHeader: (k, v) => { out.headers[k] = v; }, getHeader: (k) => out.headers[k], end: (b) => { out.body = b || ''; } };
  Object.defineProperty(res, 'statusCode', { set: (v) => { out.status = v; }, get: () => out.status });
  await handler(req, res);
  return { status: out.status, headers: out.headers, json: JSON.parse(out.body || '{}') };
}

let handler;
let db;
let fake;
function fresh() {
  db = makeDb();
  fake = fakeSupabase(db);
  serverLib.getSupabase = () => fake;
  delete require.cache[require.resolve('../api/game.js')];
  handler = require('../api/game.js');
}

test('player cookie detection distinguishes returning players from new or tampered visitors', () => {
  assert.equal(hasValidPlayerCookie({ headers: {} }), false);
  assert.equal(hasValidPlayerCookie({ headers: { cookie: cookieFor(PLAYER_A) } }), true);
  assert.equal(hasValidPlayerCookie({ headers: { cookie: cookieFor(PLAYER_A) + 'x' } }), false);
  assert.equal(hasValidPlayerCookie({ headers: { cookie: 'other=1; ' + cookieFor(PLAYER_B) } }), true);
});

test('new visitor snapshot skips per-player lookups and matches the empty snapshot of a fresh player', async () => {
  fresh();
  const freshCookie = cookieFor(PLAYER_A);
  // Reference: a returning-cookie player with no saved rows goes through every per-player lookup.
  const reference = await call(handler, { cookie: cookieFor(PLAYER_B) });
  const referenceQueries = fake.calls.length;
  handler.clearCaches();
  fake.calls.length = 0;
  void freshCookie;

  const newbie = await call(handler, {});
  assert.equal(newbie.status, 200);
  assert.match(String(newbie.headers['Set-Cookie']), /tenup_player=/);
  assert.deepEqual(newbie.json, reference.json);
  assert.deepEqual(Object.keys(newbie.json), ['displayName', 'dailyChallenge', 'dailyState', 'practiceState', 'stats', 'categoryStats', 'rankings']);
  // Before: rate limit + challenge + stats + practice session + profile + category stats + daily state + attempts + profiles + option-order lookup = 10.
  assert.equal(referenceQueries, 10);
  // After: rate limit + challenge + attempts + profiles + option-order lookup = 5 (and 1 once shared data is cached).
  assert.deepEqual(fake.calls, ['tenup_rate_limit', 'tenup_get_daily_challenge', 'tenup_daily_attempts', 'tenup_player_profiles', 'tenup_questions']);

  fake.calls.length = 0;
  await call(handler, {});
  assert.deepEqual(fake.calls, ['tenup_rate_limit']);
});

test('returning players still get their own saved state', async () => {
  fresh();
  const res = await call(handler, { cookie: cookieFor(PLAYER_A) });
  // Regression: profile and category stats were once destructured in swapped order.
  assert.equal(res.json.displayName, 'Ann');
  assert.deepEqual(res.json.categoryStats, { geography: { total: 3, correct: 2 } });
  assert.deepEqual(res.json.dailyState, db.dailyState[PLAYER_A]);
  assert.deepEqual(res.json.practiceState, db.practiceState[OTHER]);
  assert.deepEqual(res.json.stats, db.stats[PLAYER_A]);
  assert.equal(res.json.rankings.entries[0].isYou, true);
});

test('shared challenge and rankings are cached, with isYou computed per request', async () => {
  fresh();
  const a = await call(handler, { cookie: cookieFor(PLAYER_A) });
  fake.calls.length = 0;
  const b = await call(handler, { cookie: cookieFor(PLAYER_B) });
  assert.ok(!fake.calls.includes('tenup_get_daily_challenge'), 'challenge served from cache');
  assert.ok(!fake.calls.includes('tenup_daily_attempts'), 'rankings served from cache');
  assert.equal(a.json.rankings.entries[0].isYou, true);
  assert.equal(b.json.rankings.entries[0].isYou, false);
  assert.equal(b.json.rankings.entries[0].playerId, undefined);
  assert.deepEqual(Object.keys(b.json.rankings.entries[0]), ['place', 'displayName', 'isYou', 'score', 'completedAt', 'durationSeconds']);
});

test('completing a daily attempt clears that challenge rankings cache', async () => {
  fresh();
  await call(handler, { cookie: cookieFor(PLAYER_B) });
  db.attempts.push({ challenge_id: CHALLENGE, player_id: PLAYER_B, score: 10, completed_at: '2026-12-17T13:00:00Z', elapsed_seconds: 50 });
  const done = await call(handler, { method: 'POST', cookie: cookieFor(PLAYER_B), body: { action: 'answer', mode: 'daily', sessionId: OTHER, questionId: 'q-1', choiceIndex: 1 } });
  assert.equal(done.status, 200);
  const after = await call(handler, { cookie: cookieFor(PLAYER_B) });
  assert.equal(after.json.rankings.total, 2);
});

test('cached challenge is not reused after the date rolls over, and expires after its TTL', async (t) => {
  fresh();
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-18T04:59:30Z') }); // 23:59:30 ET
  await call(handler, {});
  fake.calls.length = 0;
  await call(handler, {});
  assert.ok(!fake.calls.includes('tenup_get_daily_challenge'));
  t.mock.timers.setTime(Date.parse('2026-12-18T05:00:10Z')); // 00:00:10 ET, 40 s later, still within 60 s TTL
  fake.calls.length = 0;
  await call(handler, {});
  assert.ok(fake.calls.includes('tenup_get_daily_challenge'), 'rollover must refetch the challenge');
  t.mock.timers.setTime(Date.parse('2026-12-18T05:01:20Z')); // 70 s later, same day
  fake.calls.length = 0;
  await call(handler, {});
  assert.ok(fake.calls.includes('tenup_get_daily_challenge'), 'expired TTL must refetch');
});

test('vercel.json keeps routing config and adds safe cache headers', () => {
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
  assert.equal(config.cleanUrls, true);
  assert.equal(config.trailingSlash, false);
  assert.deepEqual(config.crons, [{ path: '/api/cron/daily-challenge', schedule: '0 10 * * *' }]);
  const rules = config.headers.map((h) => [h.source, h.headers.find((x) => x.key === 'Cache-Control').value]);
  const apiIndex = rules.findIndex(([source]) => source.startsWith('/api'));
  assert.equal(apiIndex, rules.length - 1, 'API rule must come last so it wins');
  assert.equal(rules[apiIndex][1], 'no-store');
  const assets = rules.find(([source]) => source.includes('css|js'));
  // Returning players must revalidate HTML and scripts on every load, otherwise a cached
  // pre-deploy app.js keeps showing the stored (mostly B) answer order.
  for (const [, value] of rules.filter(([source]) => !source.startsWith('/api'))) {
    assert.match(value, /max-age=0/);
    assert.match(value, /must-revalidate/);
    assert.doesNotMatch(value, /stale-while-revalidate/);
  }
});
