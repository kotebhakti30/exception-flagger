# Review Insights + Reply Drafter: Portfolio Write-up

**Video walkthrough (about 30 seconds, stops before the AI step):** https://drive.google.com/file/d/1b1zfqTvlhCZQ2O4ndn6sNMbMLPHHfix9/view?usp=sharing
**Code:** https://github.com/kotebhakti30/review-insights

## 1. Project in plain English
Owners of shops and restaurants get dozens of reviews and no time to read, sort and answer all of them. This web app reads a file of public reviews, groups them into themes, flags risky ones for a person, and drafts polite replies. Nothing is posted without a person approving it.

## 2. Short write-up
**Problem.** Reviews pile up unread and unanswered.

**Approach.**
- The user uploads a reviews CSV and picks the column with the review text.
- A serverless function (`/api/analyze`) sends each review to a hosted model (Llama 3.3 70B on Groq). The model returns themes, sentiment, a risk flag and a draft reply.
- A keyword safety rule (lawyer, food poisoning, police, FSSAI, discrimination and similar) sends risky reviews to a person even if the model misses them. Risky reviews get no draft.
- A person approves, edits or rejects each draft. The page tracks the edit rate and exports approved replies as CSV.
- Optional: the user uploads their own labels and the page scores the AI against them.

**What failed or surprised me.** *To be written after I run the app on my 30 labelled reviews.*

**How I measured success.** Three numbers on 30 public reviews that I label myself first: theme agreement with my labels, risky reviews caught versus false alarms, and how many drafts needed edits.

## 3. Evidence of checking
**Status: not run yet.** The app needs a Groq API key, so the results table is empty. I will fill it in with real numbers rather than estimates.

| Measure | Result |
|---|---|
| Reviews in test set (labelled by me) | 30 (the repo currently has 8 sample reviews) |
| Theme agreement with my labels | __ / 30 |
| Risky reviews caught | __ of __ |
| False alarms | __ |
| Drafts that needed edits | __ of __ |

**Test list (to add):** the 30 reviews with my labels, the AI's output next to each, where it was wrong, and what I changed.

## 4. Responsible use
- **Personal data:** public reviews only, with reviewer names removed before upload. No personal data goes into prompts.
- **Sources cited:** not applicable; every reply is about one review the user supplied.
- **Human approval:** a person approves, edits or rejects every draft before anything is posted. Risky reviews are never drafted. Replies never promise refunds. The API key lives only in Vercel environment variables.

## 5. Clear communication
The video shows the upload screen and sample files, then a card explaining the steps and the safety rules.

## 6. Next steps
- Run the app with a Groq key on 30 labelled reviews and fill in section 3.
- Add the "what failed" notes.
- Add the live Vercel link to the repo README.
