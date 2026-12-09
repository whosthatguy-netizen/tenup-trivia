const test = require("node:test");
const assert = require("node:assert/strict");
const {isUuid, addIsoDays, safeSecretMatch, verifySameOrigin, parseJsonBody, getPlayerId} = require("../api/_lib/server");
test("UUID validation", () => { assert.equal(isUuid("550e8400-e29b-41d4-a716-446655440000"), true); assert.equal(isUuid("not-a-uuid"), false); });
test("date rollovers", () => { assert.equal(addIsoDays("2026-12-31",1),"2027-01-01"); assert.equal(addIsoDays("2028-02-28",1),"2028-02-29"); });
test("secret comparison", () => { assert.equal(safeSecretMatch("abc","abc"),true); assert.equal(safeSecretMatch("abc","abd"),false); assert.equal(safeSecretMatch("abc",""),false); });
test("origin guard", () => { assert.equal(verifySameOrigin({headers:{host:"tenup.example",origin:"https://tenup.example"}}),true); assert.equal(verifySameOrigin({headers:{host:"tenup.example",origin:"https://other.example"}}),false); });
test("reject non-JSON requests", async () => { await assert.rejects(parseJsonBody({headers:{"content-type":"text/plain"}}), {status:415}); });
test("signed cookie survives round trip and rejects tampering", () => { process.env.TENUP_PLAYER_COOKIE_SECRET="a".repeat(48); let cookie; const res={setHeader:(key,value)=>{cookie=value}}; const id=getPlayerId({headers:{"x-forwarded-proto":"https"}},res); assert.match(cookie,/HttpOnly/); assert.match(cookie,/Secure/); const pair=cookie.split(";")[0]; assert.equal(getPlayerId({headers:{cookie:pair}},res),id); assert.notEqual(getPlayerId({headers:{cookie:pair+"x"}},res),id); });
