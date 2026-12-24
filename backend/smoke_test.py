"""Smoke test alur API EduGuard (login -> data -> diagnosa -> simpan -> cek riwayat)."""
import json
import urllib.request
import urllib.error

BASE = "http://127.0.0.1:8000"


def req(path, method="GET", body=None, token=None):
    headers = {"Accept": "application/json"}
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


status, h = req("/health")
assert status == 200 and h["database"] == "connected", h
print("health:", h)

status, login = req("/api/auth/login", "POST", {"email": "rina.wulandari@kampus.ac.id", "password": "dosen123"})
assert status == 200, login
token = login["access_token"]
print("login:", login["user"]["name"], login["user"]["role"])

for ep in ["/api/students", "/api/symptoms", "/api/rules", "/api/consultations", "/api/backups", "/api/stats"]:
    st, data = req(ep, token=token)
    assert st == 200, (ep, data)
    print(f"{ep}: {len(data) if isinstance(data, list) else data}")

st, diag = req("/api/diagnose", "POST", {
    "student_id": "S05", "semester": "2025/2026 Genap",
    "facts": {"G01": 1.0, "G03": 1.0, "G05": 1.0, "G09": 1.0}
}, token=token)
assert st == 200, diag
print("diagnose:", diag["finalRisk"], round(diag["finalCf"], 3), [t["ruleCode"] for t in diag["triggered"]])
assert diag["finalRisk"] == "Tinggi"

st, saved = req("/api/consultations", "POST", {
    "student_id": "S05", "semester": "2025/2026 Genap",
    "facts": {"G01": 1.0, "G03": 1.0, "G05": 1.0, "G09": 1.0}
}, token=token)
assert st == 201, saved
print("saved consultation:", saved["id"], saved["risk"], saved["studentName"])

# Pastikan admin bisa akses KB write, dosen tidak (403)
st, _ = req("/api/symptoms", "POST", {"code": "G99", "description": "Test", "category": "Nilai", "expertCf": 0.5}, token=token)
assert st == 403, st
st, admin = req("/api/auth/login", "POST", {"email": "admin@kampus.ac.id", "password": "admin123"})
assert st == 200
st, _ = req("/api/symptoms", "POST", {"code": "G99", "description": "Test sementara", "category": "Nilai", "expertCf": 0.5}, token=admin["access_token"])
assert st == 201, st
st, _ = req("/api/symptoms/G99", "DELETE", token=admin["access_token"])
assert st == 200, st
print("role check: OK (dosen 403, admin 201/200)")

print("\nSEMUA SMOKE TEST LULUS")
