// Formulas behind the Calculators page. Plain functions, so they are easy to check.

/** All times in ns. Skew is positive when the capture clock arrives later. */
export function timing({ period, tcq, max, min, setup, hold, skew }) {
  const need = tcq + max + setup - skew
  return { setupSlack: period - need, holdSlack: tcq + min - hold - skew, fmax: need > 0 ? 1000 / need : Infinity }
}

/** Words that pile up while a burst is written. wGap / rGap: idle clocks after each write / read. */
export function fifoDepth({ fw, fr, burst, wGap, rGap }) {
  const time = burst * (1 + wGap) / fw                       // in us, frequencies in MHz
  const read = Math.floor(time * fr / (1 + rGap) + 1e-9)     // the small term hides rounding noise
  return { time: time * 1000, read, depth: Math.max(1, burst - read), keepsUp: read >= burst }
}

/** pF, V, MHz, mA in; mW out. */
export function power({ activity, cap, vdd, freq, leak }) {
  const dynamic = activity * cap * vdd * vdd * freq / 1000
  return { dynamic, leakage: vdd * leak, total: dynamic + vdd * leak }
}

/** Reads 42, -5, 0x2A, 0b1010, 8'hFF or 1010b style input. Returns null when it is not a number or does not fit. */
export function parseNumber(text, width) {
  const s = text.trim().replace(/[_\s]/g, '')
  const m = /^(-?)(?:0x|(?:\d+)?'s?h)([\da-f]+)$/i.exec(s) || /^(-?)(?:0b|(?:\d+)?'s?b)([01]+)$/i.exec(s) || /^(-?)(?:(?:\d+)?'s?d)?(\d+)$/i.exec(s)
  if (!m) return null
  const base = /^-?(?:0x|\d*'s?h)/i.test(s) ? '0x' : /^-?(?:0b|\d*'s?b)/i.test(s) ? '0b' : ''
  let v = BigInt(base + m[2])
  if (m[1]) v = -v
  const top = 1n << BigInt(width)
  if (v >= top || v < -(top >> 1n)) return null
  return v < 0n ? v + top : v
}
export function forms(v, width) {
  const w = BigInt(width), top = 1n << w, bin = v.toString(2).padStart(width, '0')
  const group = s => s.replace(/\B(?=(.{4})+$)/g, '_')
  return {
    unsigned: v.toString(), signed: (v >= top >> 1n ? v - top : v).toString(),
    hex: `${width}'h${v.toString(16).toUpperCase().padStart(Math.ceil(width / 4), '0')}`,
    binary: `${width}'b${group(bin)}`, gray: `${width}'b${group((v ^ (v >> 1n)).toString(2).padStart(width, '0'))}`,
    ones: [...bin].filter(x => x === '1').length,
  }
}

/** Clock in MHz. */
export function baud({ clock, rate, over }) {
  const divide = Math.max(1, Math.round(clock * 1e6 / (rate * over)))
  const actual = clock * 1e6 / (divide * over)
  return { divide, actual, error: 100 * (actual - rate) / rate }
}

/** Mean time between synchroniser failures in years. ns, ps, ps, MHz, MHz. */
export function mtbf({ settle, tau, window, fclk, fdata }) {
  const log10 = settle * 1000 / tau / Math.LN10 - Math.log10(window * 1e-12 * fclk * 1e6 * fdata * 1e6) - Math.log10(365.25 * 86400)
  return { log10, years: 10 ** log10 }
}
