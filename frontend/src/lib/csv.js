// Utilitas impor/ekspor CSV & JSON untuk manajemen data dan pengujian batch (FR-06).

export function downloadBlob(content, fileName, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}

export function exportJson(data, fileName) {
  downloadBlob(JSON.stringify(data, null, 2), fileName, 'application/json;charset=utf-8;')
}

export function exportCsv(headers, rows, fileName) {
  const csv = [headers, ...rows]
    .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n')
  downloadBlob(csv, fileName, 'text/csv;charset=utf-8;')
}

export function parseCsvLine(line) {
  const out = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      out.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur.trim())
  return out
}

export function parseCsvObjects(text) {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2) return []
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase())
  return lines.slice(1).map((line) => {
    const vals = parseCsvLine(line)
    const obj = {}
    headers.forEach((h, i) => {
      obj[h] = vals[i] ?? ''
    })
    return obj
  })
}
