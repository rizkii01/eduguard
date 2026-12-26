"""Uji beban Locust untuk EduGuard API (PRD Bagian 5 & 8: 20, 50, dan 100 VU).

Jalankan contoh:
  locust -f loadtest/locustfile.py --host=http://127.0.0.1:8000
"""
import os
from locust import HttpUser, between, task


class EduGuardUser(HttpUser):
    wait_time = between(0.5, 1.5)
    token = ""

    def on_start(self):
        email = os.getenv("LOADTEST_EMAIL", "rina.wulandari@kampus.ac.id")
        password = os.getenv("LOADTEST_PASSWORD", "dosen123")
        with self.client.post(
            "/api/auth/login",
            json={"email": email, "password": password},
            catch_response=True,
        ) as resp:
            if resp.status_code == 200:
                self.token = resp.json()["access_token"]
            else:
                resp.failure(f"Login gagal: {resp.status_code}")

    @property
    def auth_headers(self):
        return {"Authorization": f"Bearer {self.token}"} if self.token else {}

    @task(3)
    def diagnose(self):
        self.client.post(
            "/api/diagnose",
            json={
                "student_id": "S05",
                "semester": "2025/2026 Genap",
                "facts": {"G01": 1.0, "G03": 0.8, "G05": 1.0, "G09": 1.0},
            },
            headers=self.auth_headers,
        )

    @task(1)
    def health(self):
        self.client.get("/health")
