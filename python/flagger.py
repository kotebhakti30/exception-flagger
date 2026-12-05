"""Spreadsheet Exception Flagger.
Reads a CSV, flags exceptions, outputs structured JSON + a short status note.
Never crashes on bad input: problems become findings, not exceptions."""
import csv, json, re, statistics, sys
from datetime import datetime

REQUIRED = ["expense_id", "date", "employee", "category", "amount", "vendor"]
ALIASES = {"amt": "amount", "amount_inr": "amount", "emp": "employee", "name": "employee",
           "dt": "date", "type": "category", "id": "expense_id"}
VALID_CATEGORIES = {"Travel", "Food", "Software", "Supplies"}

def norm(h): return re.sub(r"\s+", "_", h.strip().lower())

def load(path):
    """Returns (rows, notes). Maps misnamed columns, skips blank rows."""
    notes, rows = [], []
    try:
        f = open(path, newline="", encoding="utf-8-sig")
    except OSError as e:
        return [], [f"Could not open file: {e}"]
    with f:
        reader = csv.reader(f)
        header = next(reader, None)
        if not header:
            return [], ["File is empty"]
        cols = []
        for h in header:
            n = norm(h)
            mapped = ALIASES.get(n, n)
            if mapped != h:
                notes.append(f"Column '{h}' mapped to '{mapped}'")
            cols.append(mapped)
        missing = [c for c in REQUIRED if c not in cols]
        if missing:
            notes.append(f"Required columns missing: {missing}")
        blanks = 0
        for line_no, raw in enumerate(reader, start=2):
            if not any(c.strip() for c in raw):
                blanks += 1; continue
            r = dict(zip(cols, [c.strip() for c in raw])); r["_line"] = line_no
            rows.append(r)
        if blanks: notes.append(f"Skipped {blanks} blank row(s)")
    return rows, notes

def parse_amount(s):
    try: return float(s)
    except (ValueError, TypeError): return None

def parse_date(s):
    try: return datetime.strptime(s, "%Y-%m-%d")
    except (ValueError, TypeError): return None

def flag(rows):
    findings = []
    def add(r, issue, detail): findings.append({"expense_id": r.get("expense_id", "?"), "line": r["_line"], "issue": issue, "detail": detail})

    # per-category robust stats from valid positive amounts
    by_cat = {}
    for r in rows:
        a = parse_amount(r.get("amount"))
        if a is not None and a > 0 and r.get("category") in VALID_CATEGORIES:
            by_cat.setdefault(r["category"], []).append(a)
    stats = {c: (statistics.median(v), statistics.median([abs(x - statistics.median(v)) for x in v]) or 1)
             for c, v in by_cat.items() if len(v) >= 5}

    seen = {}
    for r in rows:
        # missing values
        for col in REQUIRED:
            if col != "expense_id" and not r.get(col):
                add(r, "missing_value", f"'{col}' is empty")
        # formats
        if r.get("date") and parse_date(r["date"]) is None:
            add(r, "bad_format", f"date '{r['date']}' is not YYYY-MM-DD / not a real date")
        a = parse_amount(r.get("amount"))
        if r.get("amount") and a is None:
            add(r, "bad_format", f"amount '{r['amount']}' is not a number")
        if a is not None and a < 0:
            add(r, "negative_amount", f"amount {a}")
        if r.get("category") and r["category"] not in VALID_CATEGORIES:
            add(r, "invalid_category", f"'{r['category']}' not in {sorted(VALID_CATEGORIES)}")
        # outliers (modified z-score > 8 vs category median; robust to the outliers themselves)
        if a is not None and a > 0 and r.get("category") in stats:
            med, mad = stats[r["category"]]
            z = 0.6745 * (a - med) / mad
            if z > 8:
                add(r, "outlier", f"amount {a:.0f} vs {r['category']} median {med:.0f}")
        # duplicates: same date/employee/category/amount/vendor as an earlier row
        key = tuple(r.get(c, "") for c in ("date", "employee", "category", "amount", "vendor"))
        if all(key):
            if key in seen:
                add(r, "duplicate", f"same as {seen[key]}")
            else:
                seen[key] = r.get("expense_id", "?")
    return findings

def status_note(n_rows, findings, notes):
    counts = {}
    for f in findings: counts[f["issue"]] = counts.get(f["issue"], 0) + 1
    flagged_rows = len({f["line"] for f in findings})
    parts = ", ".join(f"{v} {k.replace('_',' ')}" for k, v in sorted(counts.items(), key=lambda x: -x[1])) or "none"
    note = f"Checked {n_rows} rows. {flagged_rows} need review ({parts})."
    if notes: note += " File notes: " + "; ".join(notes) + "."
    return note + " All flags need human review before any correction is made."

def run(path):
    rows, notes = load(path)
    findings = flag(rows) if rows else []
    return {"file": path, "rows_checked": len(rows), "file_notes": notes,
            "findings": findings, "status_note": status_note(len(rows), findings, notes)}

if __name__ == "__main__":
    out = run(sys.argv[1] if len(sys.argv) > 1 else "messy_expenses.csv")
    json.dump(out, open("report.json", "w"), indent=2)
    print(out["status_note"]); print("Full report: report.json")
