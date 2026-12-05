/* Exception Flagger core. Runs in the browser and in Node (node test.js).
   Bad input never throws: problems become findings or file notes. */
(function (root) {
  const REQUIRED = ["expense_id", "date", "employee", "category", "amount", "vendor"];
  const ALIASES = { amt: "amount", amount_inr: "amount", emp: "employee", name: "employee",
                    dt: "date", type: "category", id: "expense_id" };
  const VALID_CATEGORIES = ["Travel", "Food", "Software", "Supplies"];

  const norm = (h) => h.trim().toLowerCase().replace(/\s+/g, "_");

  // Minimal CSV parser: quotes, escaped quotes, CRLF, BOM.
  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, "");
    const rows = []; let row = [], cell = "", inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') inQ = false;
        else cell += c;
      } else if (c === '"') inQ = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); rows.push(row); row = []; cell = "";
      } else cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  function parseAmount(s) { return /^-?\d+(\.\d+)?$/.test(s || "") ? parseFloat(s) : null; }
  function validDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }

  function load(text) {
    const notes = [];
    if (!text || !text.trim()) return { rows: [], columns: [], notes: ["File is empty."] };
    const parsed = parseCSV(text);
    const header = parsed.shift();
    const columns = header.map((h) => { const n = norm(h), m = ALIASES[n] || n;
      if (m !== h) notes.push(`Column "${h}" was read as "${m}".`); return m; });
    const missing = REQUIRED.filter((c) => !columns.includes(c));
    if (missing.length) notes.push(`Required columns missing: ${missing.join(", ")}.`);
    const rows = []; let blanks = 0;
    parsed.forEach((raw, i) => {
      if (!raw.some((c) => c.trim())) { blanks++; return; }
      const r = { _line: i + 2 };
      columns.forEach((c, j) => (r[c] = (raw[j] || "").trim()));
      rows.push(r);
    });
    if (blanks) notes.push(`Skipped ${blanks} blank row(s).`);
    return { rows, columns, notes };
  }

  function flag(rows) {
    const findings = [];
    const add = (r, issue, column, detail) =>
      findings.push({ expense_id: r.expense_id || "?", line: r._line, issue, column, detail });

    const byCat = {};
    rows.forEach((r) => { const a = parseAmount(r.amount);
      if (a !== null && a > 0 && VALID_CATEGORIES.includes(r.category)) (byCat[r.category] ||= []).push(a); });
    const stats = {};
    Object.entries(byCat).forEach(([c, v]) => { if (v.length >= 5) {
      const med = median(v); stats[c] = { med, mad: median(v.map((x) => Math.abs(x - med))) || 1 }; } });

    const seen = {};
    rows.forEach((r) => {
      REQUIRED.filter((c) => c !== "expense_id").forEach((c) => {
        if (!r[c]) add(r, "missing_value", c, `"${c}" is empty`); });
      if (r.date && !validDate(r.date)) add(r, "bad_format", "date", `"${r.date}" is not a real YYYY-MM-DD date`);
      const a = parseAmount(r.amount);
      if (r.amount && a === null) add(r, "bad_format", "amount", `"${r.amount}" is not a number`);
      if (a !== null && a < 0) add(r, "negative_amount", "amount", `Amount is ${a}`);
      if (r.category && !VALID_CATEGORIES.includes(r.category))
        add(r, "invalid_category", "category", `"${r.category}" is not one of ${VALID_CATEGORIES.join(", ")}`);
      if (a !== null && a > 0 && stats[r.category]) {
        const { med, mad } = stats[r.category];
        if (0.6745 * (a - med) / mad > 8)
          add(r, "outlier", "amount", `${a} is far above the ${r.category} median of ${med}`);
      }
      const key = ["date", "employee", "category", "amount", "vendor"].map((c) => r[c] || "");
      if (key.every(Boolean)) {
        const k = key.join("|");
        if (seen[k]) add(r, "duplicate", "expense_id", `Same details as ${seen[k]}`);
        else seen[k] = r.expense_id || "?";
      }
    });
    return findings;
  }

  const label = (k) => k.replace(/_/g, " ");

  function statusNote(n, findings, notes) {
    const counts = {};
    findings.forEach((f) => (counts[f.issue] = (counts[f.issue] || 0) + 1));
    const flagged = new Set(findings.map((f) => f.line)).size;
    const parts = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${label(k)}`).join(", ") || "none";
    let s = `Checked ${n} rows. ${flagged} need review (${parts}).`;
    if (notes.length) s += " File notes: " + notes.join(" ");
    return s + " Every flag needs a person's review before anything is corrected.";
  }

  function analyze(text) {
    const { rows, columns, notes } = load(text);
    const findings = rows.length ? flag(rows) : [];
    return { rowsChecked: rows.length, columns, rows, fileNotes: notes, findings,
             statusNote: statusNote(rows.length, findings, notes) };
  }

  const api = { analyze, parseCSV, label };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Flagger = api;
})(typeof window !== "undefined" ? window : globalThis);
