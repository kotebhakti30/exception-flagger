"""Generates a messy expenses CSV plus ground_truth.json (the 20 planted errors)."""
import csv, json, random
random.seed(42)

CATS = {"Travel": (800, 4000), "Food": (150, 900), "Software": (500, 3000), "Supplies": (100, 1200)}
EMPLOYEES = ["Asha", "Rohan", "Meera", "Kabir", "Isha", "Vikram"]
VENDORS = ["Uber", "Zomato", "Notion", "Amazon", "IRCTC", "Staples", "Canva"]

rows = []
for i in range(1, 101):
    cat = random.choice(list(CATS))
    lo, hi = CATS[cat]
    rows.append({
        "expense_id": f"E{i:03d}",
        "date": f"2026-{random.randint(1,11):02d}-{random.randint(1,28):02d}",
        "employee": random.choice(EMPLOYEES),
        "category": cat,
        "amount": str(random.randint(lo, hi)),
        "vendor": random.choice(VENDORS),
    })

truth = []  # (index into rows, issue_type)
def plant(idx, issue):
    truth.append({"row_index": idx, "issue": issue})

# 4 outliers (amount ~10x)
for idx in (7, 33, 58, 81):
    rows[idx]["amount"] = str(int(rows[idx]["amount"]) * 10); plant(idx, "outlier")
# 4 missing values
for idx, col in ((12, "amount"), (25, "employee"), (47, "date"), (90, "vendor")):
    rows[idx][col] = ""; plant(idx, "missing_value")
# 4 bad formats
for idx, col, val in ((15, "date", "31/13/2026"), (40, "amount", "Rs. 1,200"),
                      (66, "amount", "abc"), (77, "date", "last Tuesday")):
    rows[idx][col] = val; plant(idx, "bad_format")
# 2 negative amounts
for idx in (21, 93):
    rows[idx]["amount"] = "-" + rows[idx]["amount"]; plant(idx, "negative_amount")
# 2 invalid categories
for idx, val in ((29, "Travle"), (70, "Misc??")):
    rows[idx]["category"] = val; plant(idx, "invalid_category")
# 4 duplicates appended at the end (same content, new id)
for src in (3, 18, 52, 85):
    d = dict(rows[src]); d["expense_id"] = f"E{len(rows)+1:03d}"
    rows.append(d); plant(len(rows) - 1, "duplicate")

# Structural mess (not counted in the 20): wrong header name + blank rows
header = ["expense_id", "date", "employee", "category", "Amt ", "vendor"]  # 'amount' misnamed
with open("messy_expenses.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(header)
    for n, r in enumerate(rows):
        w.writerow([r["expense_id"], r["date"], r["employee"], r["category"], r["amount"], r["vendor"]])
        if n in (30, 60):
            w.writerow([])  # blank row

# row_index -> expense_id so evaluation is independent of blank rows
for t in truth:
    t["expense_id"] = rows[t["row_index"]]["expense_id"]
json.dump(truth, open("ground_truth.json", "w"), indent=2)
print(f"{len(rows)} data rows, {len(truth)} planted errors")
