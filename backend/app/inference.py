"""Mesin inferensi Forward Chaining + Certainty Factor (sama dengan logika frontend)."""


def clamp(n, lo=0.0, hi=1.0):
    return min(hi, max(lo, n))


def combine_cf(cf1, cf2):
    if cf1 >= 0 and cf2 >= 0:
        return cf1 + cf2 * (1 - cf1)
    if cf1 < 0 and cf2 < 0:
        return cf1 + cf2 * (1 + cf1)
    return (cf1 + cf2) / (1 - min(abs(cf1), abs(cf2)))


def run_inference(facts, symptoms, rules):
    symptom_map = {s.code: s for s in symptoms}
    triggered = []

    for rule in rules:
        if not all(float(facts.get(c, 0)) > 0 for c in rule.conditions_json):
            continue

        evidence = []
        premise_cfs = []
        for code in rule.conditions_json:
            expert = float(symptom_map[code].expert_cf) if code in symptom_map else 0.8
            user = float(facts.get(code, 0))
            cf_he = clamp(expert * user)
            premise_cfs.append(cf_he)
            evidence.append({
                "code": code,
                "description": symptom_map[code].description if code in symptom_map else code,
                "expertCf": expert,
                "userCf": user,
                "cfHE": cf_he,
            })

        premise_cf = min(premise_cfs)
        rule_cf = clamp(premise_cf * float(rule.base_cf))
        triggered.append({
            "ruleCode": rule.rule_code,
            "conditions": rule.conditions_json,
            "conclusion": rule.conclusion_level,
            "recommendation": rule.recommendation,
            "baseCf": float(rule.base_cf),
            "premiseCf": premise_cf,
            "cf": rule_cf,
            "evidence": evidence,
        })

    by_level = {"Rendah": 0.0, "Sedang": 0.0, "Tinggi": 0.0}
    for t in triggered:
        by_level[t["conclusion"]] = combine_cf(by_level.get(t["conclusion"], 0.0), t["cf"])

    if by_level["Tinggi"] > 0:
        final_risk, final_cf = "Tinggi", clamp(by_level["Tinggi"])
    elif by_level["Sedang"] > 0:
        final_risk, final_cf = "Sedang", clamp(by_level["Sedang"])
    elif by_level["Rendah"] > 0:
        final_risk, final_cf = "Rendah", clamp(by_level["Rendah"])
    elif any(float(v) > 0 for v in facts.values()):
        final_risk, final_cf = "Rendah", 0.2
    else:
        final_risk, final_cf = "Rendah", 0.0

    triggered.sort(key=lambda t: t["cf"], reverse=True)
    return {
        "finalRisk": final_risk,
        "finalCf": clamp(final_cf),
        "triggered": triggered,
        "byLevel": {k: clamp(v) for k, v in by_level.items()},
        "factsCount": sum(1 for v in facts.values() if float(v) > 0),
        "recommendation": (
            triggered[0]["recommendation"]
            if triggered
            else "Tidak ada indikator risiko signifikan. Pertahankan performa belajar dan lakukan pemantauan berkala."
        ),
    }
