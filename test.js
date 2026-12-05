// Run: node test.js  -> compares flags with the 20 planted errors
const fs = require("fs");
const { analyze } = require("./flagger.js");
const truth = JSON.parse(fs.readFileSync("sample/ground_truth.json", "utf8"));
const out = analyze(fs.readFileSync("sample/messy_expenses.csv", "utf8"));
const T = new Set(truth.map((t) => t.expense_id + "|" + t.issue));
const F = new Set(out.findings.map((f) => f.expense_id + "|" + f.issue));
const caught = [...T].filter((k) => F.has(k)), fake = [...F].filter((k) => !T.has(k));
console.log(`Planted errors caught: ${caught.length} of ${T.size}`);
console.log(`False alarms: ${fake.length}`);
// Edge cases: must not throw
["", "a,b\n", "\n\n", 'x,"unterminated\n1,2'].forEach((s) => analyze(s));
console.log("Edge cases (empty, header-only, unterminated quote): no crash");
// AI step with a mocked Groq response (no network, no key needed)
(async () => {
  const AI = require("./ai.js");
  const mock = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content:
    '```json\n{"items":[{"line":' + out.findings[0].line + ',"explanation":"x","suggested_fix":"y"}]}\n```' } }] }) });
  const r = await AI.explain(out, "gsk_test", mock);
  console.log("AI step (mocked): parsed", Object.keys(r.suggestions).length, "suggestion(s)");
  const bad = async () => ({ ok: false, status: 401, json: async () => ({}) });
  try { await AI.explain(out, "gsk_bad", bad); } catch (e) { console.log("Bad key handled:", e.message); }
  try { await AI.explain(out, "", mock); } catch (e) { console.log("Empty key handled:", e.message); }
})().then(() => process.exit(caught.length === T.size && fake.length === 0 ? 0 : 1));
