"""Script validasi akurasi sistem pakar EduGuard terhadap penilaian manual pakar/dosen wali.

Pakai:
  backend\\.venv\\Scripts\\python.exe scripts/validate_expert_cases.py loadtest/sample_validation_cases.json
"""
import json
import os
import sys
from collections import Counter

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))
from app.core.database import SessionLocal
from app import models
from app.inference import run_inference

LABELS = ["Rendah", "Sedang", "Tinggi"]


def main():
    if len(sys.argv) < 2:
        print("Usage: python scripts/validate_expert_cases.py <cases.json>")
        sys.exit(1)

    with open(sys.argv[1], "r", encoding="utf-8") as f:
        cases = json.load(f)

    db = SessionLocal()
    try:
        symptoms = db.query(models.Symptom).all()
        rules = db.query(models.Rule).all()
    finally:
        db.close()

    correct = 0
    confusion = Counter()
    print(f"{'Kasus':<10} {'Pakar':<8} {'Sistem':<8} {'CF':<7} {'Status':<8} Rules")
    print("-" * 68)
    for c in cases:
        res = run_inference(c["facts"], symptoms, rules)
        expected = c["expert_label"]
        predicted = res["finalRisk"]
        ok = expected == predicted
        if ok:
            correct += 1
        confusion[(expected, predicted)] += 1
        rule_codes = [t["ruleCode"] for t in res["triggered"]]
        print(f"{c['id']:<10} {expected:<8} {predicted:<8} {res['finalCf']:<7.3f} {'COCOK' if ok else 'BEDA':<8} {rule_codes}")

    total = len(cases)
    acc = (correct / total * 100) if total else 0.0
    print("-" * 68)
    print(f"Akurasi Total: {correct}/{total} ({acc:.1f}%)")
    print("\nConfusion Matrix (baris=Pakar, kolom=Sistem):")
    print(f"{'':<10}" + "".join(f"{lbl:<10}" for lbl in LABELS))
    for exp in LABELS:
        row = "".join(f"{confusion[(exp, pred)]:<10}" for pred in LABELS)
        print(f"{exp:<10}{row}")


if __name__ == "__main__":
    main()
