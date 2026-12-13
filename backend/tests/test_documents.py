from pathlib import Path
from pypdf import PdfReader

DOCS = {
    "HR_Employee_Handbook.pdf": "working schedule",
    "HR_Leave_Policy.pdf": "carry",
    "HR_Recruitment_Policy.pdf": "probationary",
    "IT_Security_Policy.pdf": "password",
    "IT_Acceptable_Use_Policy.pdf": "software",
    "Finance_Expense_Policy.pdf": "accommodation",
    "Finance_Travel_Reimbursement.pdf": "ground transportation",
    "Benefits_Handbook.pdf": "learning allowance",
}


def test_all_eight_real_pdfs_are_readable():
    folder = Path(__file__).resolve().parents[1] / "data" / "documents"
    assert {p.name for p in folder.glob("*.pdf")} == set(DOCS)
    for name, phrase in DOCS.items():
        reader = PdfReader(folder / name)
        text = " ".join(page.extract_text() or "" for page in reader.pages).lower()
        assert phrase in text, f"{name} missing relevant PDF source text"


def test_no_private_llm_secrets_committed():
    import os
    assert not (Path(__file__).resolve().parents[1] / ".env").exists() or os.getenv("ALLOW_LOCAL_ENV_TEST") == "1"
