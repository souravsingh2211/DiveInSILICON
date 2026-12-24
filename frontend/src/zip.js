// Minimal ZIP writer (files are stored without compression), so no library is needed.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n })
const crc32 = b => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0 }

/** files = [[path, text]]. Returns a Blob. */
export function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = []
  const now = new Date(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate()
  let at = 0
  for (const [path, text] of files) {
    const name = enc.encode(path), data = enc.encode(text), head = new DataView(new ArrayBuffer(26))
    head.setUint16(0, 20, true); head.setUint16(2, 0x0800, true)              // version, UTF-8 names
    head.setUint16(6, time, true); head.setUint16(8, date, true)
    head.setUint32(10, crc32(data), true); head.setUint32(14, data.length, true); head.setUint32(18, data.length, true)
    head.setUint16(22, name.length, true)
    parts.push(Uint8Array.of(80, 75, 3, 4), head.buffer, name, data)
    const tail = new DataView(new ArrayBuffer(16)); tail.setUint32(12, at, true)
    central.push(Uint8Array.of(80, 75, 1, 2, 20, 0), head.buffer, tail.buffer.slice(2), name)
    at += 30 + name.length + data.length
  }
  const size = central.reduce((n, p) => n + p.byteLength, 0), end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true)
  end.setUint32(12, size, true); end.setUint32(16, at, true)
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' })
}

export function saveBlob(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
