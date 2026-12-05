"""Scores flagger output against ground_truth.json -> the numbers for your write-up."""
import json
from flagger import run

truth = {(t["expense_id"], t["issue"]) for t in json.load(open("ground_truth.json"))}
found = {(f["expense_id"], f["issue"]) for f in run("messy_expenses.csv")["findings"]}
hit, missed, false_alarms = truth & found, truth - found, found - truth
print(f"Planted errors caught: {len(hit)} of {len(truth)}")
print(f"False alarms: {len(false_alarms)}")
if missed: print("Missed:", sorted(missed))
if false_alarms: print("False alarms:", sorted(false_alarms))
