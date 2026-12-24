// Utilitas format nilai Certainty Factor.
// Logika inferensi Forward Chaining + CF berjalan di backend FastAPI (/api/diagnose & /api/consultations).
export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n))
}

export function formatCf(v) {
  return `${Math.round((v || 0) * 100)}%`
}
