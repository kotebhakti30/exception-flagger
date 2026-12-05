/* Optional AI step using Groq's free tier (OpenAI-compatible endpoint).
   Rules still do the detecting; the model only explains flags and suggests fixes.
   The user's own key is used from the browser and is never stored in the repo. */
(function (root) {
  const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
  const MODEL = "llama-3.1-8b-instant";   // change here if Groq retires this model
  const MAX_ROWS = 25;                    // keeps each request small for free-tier limits

  const SYSTEM = "You help a finance reviewer check a spreadsheet. You receive rows that rule-based checks flagged. " +
    "For each row write one plain-English sentence explaining the problem and one suggested fix. " +
    "Never invent a correct value. If it cannot be known from the row, say who or what to check (for example the receipt or the employee). " +
    'Reply with JSON only, no other text: {"items":[{"line":<number>,"explanation":"...","suggested_fix":"..."}]}';

  function buildPayload(report) {
    const byLine = {};
    report.findings.forEach((f) => (byLine[f.line] ||= []).push(`${f.issue}: ${f.detail}`));
    const lines = Object.keys(byLine).slice(0, MAX_ROWS);
    const items = lines.map((ln) => {
      const row = report.rows.find((r) => String(r._line) === ln);
      const fields = {}; report.columns.forEach((c) => (fields[c] = row[c]));
      return { line: Number(ln), row: fields, issues: byLine[ln] };
    });
    return { items, truncated: Object.keys(byLine).length > MAX_ROWS };
  }

  function parseReply(text) {
    const clean = String(text).replace(/```json|```/g, "").trim();
    const start = clean.indexOf("{"), end = clean.lastIndexOf("}");
    const obj = JSON.parse(clean.slice(start, end + 1));
    const out = {};
    (obj.items || []).forEach((i) => { if (i && typeof i.line === "number")
      out[i.line] = { explanation: String(i.explanation || ""), suggested_fix: String(i.suggested_fix || "") }; });
    return out;
  }

  async function explain(report, apiKey, fetchFn) {
    const f = fetchFn || root.fetch;
    if (!apiKey || !apiKey.trim()) throw new Error("Paste your Groq API key first.");
    const { items, truncated } = buildPayload(report);
    if (!items.length) return { suggestions: {}, truncated: false };
    let res;
    try {
      res = await f(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey.trim() },
        body: JSON.stringify({ model: MODEL, temperature: 0, max_tokens: 2000,
          messages: [{ role: "system", content: SYSTEM }, { role: "user", content: JSON.stringify(items) }] }),
      });
    } catch (e) { throw new Error("Could not reach Groq. Check your internet connection."); }
    if (res.status === 401) throw new Error("Groq rejected the key. Check that you copied all of it.");
    if (res.status === 429) throw new Error("Free-tier limit reached. Wait a minute and try again.");
    if (!res.ok) throw new Error(`Groq returned an error (${res.status}).`);
    const data = await res.json();
    try { return { suggestions: parseReply(data.choices[0].message.content), truncated }; }
    catch (e) { throw new Error("The AI reply was not valid JSON. Try again."); }
  }

  const api = { explain, buildPayload, parseReply, MODEL };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.GroqAI = api;
})(typeof window !== "undefined" ? window : globalThis);
