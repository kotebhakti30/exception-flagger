# Exception Flagger

**Live demo:** https://market-brief-proof-e75k.vercel.app/
|  **Code:** https://github.com/kotebhakti30/exception-flagger
|  **Portfolio write-up:** [PORTFOLIO.md](Review-Insights_PORTFOLIO.md)


Click "Use the sample file" on the live page to see it flag 20 planted errors in a messy expenses sheet.

A small website that reads an expenses CSV and flags rows a person should check: duplicates, missing values, wrong formats, negative amounts, unknown categories and outliers. It writes a status note and a downloadable JSON report. Everything runs in the browser, so no file is uploaded anywhere.

## Run it
Option A: double-click `index.html`.
Option B (local server):

    python -m http.server 8000      # then open http://localhost:8000

## Test it
Needs Node.js 18+ (nodejs.org). Prints how many of the 20 planted errors are caught and how many false alarms occur:

    node test.js

## Project layout
    index.html        page and interface
    flagger.js        detection logic (browser and Node)
    ai.js             optional Groq step: explains flags, suggests fixes
    sample-data.js    sample CSV embedded for the "Use the sample file" button
    sample/           messy_expenses.csv + ground_truth.json (the 20 planted errors)
    python/           optional Python version of the same logic
    test.js           evaluation script

## Optional AI step (Groq, free tier)
1. Create a free key at https://console.groq.com/keys (no card needed at the time of writing; check Groq's current limits).
2. Open the site, analyse a file, paste the key in the AI box, click "Explain flagged rows".
3. Approve or reject each suggestion. Decisions are included in the downloaded JSON.
The key is typed into the page each time. Never put it in the code or commit it. Model name is set at the top of `ai.js`.

## Write-up (fill in as you test)
- Problem: finance teams spend time hunting errors in spreadsheets by hand.
- Approach: rule-based checks + robust outlier statistics; every flag is explained; a person reviews before any change.
- How measured: 20 planted errors plus structural mess (misnamed column, blank rows). Caught __ of 20, false alarms __.
- What failed: (record honestly)
- Responsible use: synthetic data only, no personal data, nothing is auto-corrected.
