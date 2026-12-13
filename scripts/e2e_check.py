#!/usr/bin/env python3
"""Honest live-model smoke test: runs ONLY against the deployed FastAPI service."""
import json
import sys
import urllib.parse
import urllib.request
import urllib.error

QUESTIONS = {
    "HR_Employee_Handbook.pdf": "What is the regular five-day working schedule, including meal break?",
    "HR_Leave_Policy.pdf": "What is the unused annual leave carry-forward limit and expiration date?",
    "HR_Recruitment_Policy.pdf": "What is the ordinary probation duration for a new hire?",
    "IT_Security_Policy.pdf": "How quickly should a suspected information security incident be reported?",
    "IT_Acceptable_Use_Policy.pdf": "Do employees need permission before installing unapproved software?",
    "Finance_Expense_Policy.pdf": "How soon must a claim normally be submitted after an expense?",
    "Finance_Travel_Reimbursement.pdf": "What approvals apply when booking business travel?",
    "Benefits_Handbook.pdf": "What annual learning reimbursement is available for approved certifications?",
}


def get(url):
    with urllib.request.urlopen(url, timeout=180) as r:
        return r.read()


def ask(base, question):
    request = urllib.request.Request(
        base + "/ask",
        data=json.dumps({"question": question}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=240) as r:
        return json.loads(r.read())


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python scripts/e2e_check.py https://ACTUAL-RENDER-URL")
    base = sys.argv[1].rstrip("/")
    EXPECTED_FACTS = {
        "HR_Employee_Handbook.pdf": ["9", "6"],
        "HR_Leave_Policy.pdf": ["5", "march"],
        "HR_Recruitment_Policy.pdf": ["six", "6"],
        "IT_Security_Policy.pdf": ["immediate"],
        "IT_Acceptable_Use_Policy.pdf": ["approv"],
        "Finance_Expense_Policy.pdf": ["30"],
        "Finance_Travel_Reimbursement.pdf": ["approv"],
        "Benefits_Handbook.pdf": ["25,000"],
    }
    failures = []
    for expected_pdf, question in QUESTIONS.items():
        try:
            result = ask(base, question)
            # Verify actual generated answer content, not just the existence of citations.
            answer_text = result.get("answer", "").lower()
            anchors = EXPECTED_FACTS[expected_pdf]
            if expected_pdf == "HR_Recruitment_Policy.pdf":
                valid = any(anchor in answer_text for anchor in anchors)
            else:
                valid = all(anchor in answer_text for anchor in anchors)
            if not valid:
                raise AssertionError("Answer missed expected facts: " + str(anchors))
            sources = result.get("sources", [])
            if not any(s.get("source", "").endswith(expected_pdf) for s in sources):
                raise AssertionError("Expected source absent from actual model's cited documents: " + str(sources))
            for src in sources:
                path = urllib.parse.quote(src["source"], safe="")
                data = get(base + "/documents/" + path)
                if not data.startswith(b"%PDF"):
                    raise AssertionError("Citation did not resolve to a PDF")
            print("PASS", expected_pdf, "|", result["answer"][:130].replace("\n", " "))
        except Exception as exc:
            print("FAIL", expected_pdf, repr(exc))
            failures.append(expected_pdf)
    print(f"Results: {len(QUESTIONS)-len(failures)}/{len(QUESTIONS)} passed with real Gemini backend")
    if failures:
        sys.exit(1)


if __name__ == "__main__":
    main()
