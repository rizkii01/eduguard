// Uji beban k6 untuk EduGuard API (PRD Bagian 5 & 8: 20, 50, dan 100 VU).
// Jalankan contoh:
//   k6 run loadtest/k6_diagnose.js
//   k6 run -e BASE_URL=http://localhost:8080 -e EMAIL=rina.wulandari@kampus.ac.id -e PASSWORD=dosen123 loadtest/k6_diagnose.js

import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:8000'
const EMAIL = __ENV.EMAIL || 'rina.wulandari@kampus.ac.id'
const PASSWORD = __ENV.PASSWORD || 'dosen123'

export const options = {
  stages: [
    { duration: '20s', target: 20 },
    { duration: '30s', target: 50 },
    { duration: '30s', target: 100 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1000'],
  },
}

export function setup() {
  const res = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  )
  check(res, { 'login 200': (r) => r.status === 200 })
  return { token: res.json('access_token') }
}

export default function (data) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.token}`,
  }
  const payload = JSON.stringify({
    student_id: 'S05',
    semester: '2025/2026 Genap',
    facts: { G01: 1.0, G03: 0.8, G05: 1.0, G09: 1.0 },
  })
  const res = http.post(`${BASE_URL}/api/diagnose`, payload, { headers })
  check(res, {
    'diagnose status 200': (r) => r.status === 200,
    'diagnose has risk': (r) => !!r.json('finalRisk'),
  })
  sleep(0.5)
}
