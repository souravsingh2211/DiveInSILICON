// Long-channel (square-law) NMOS, the same model as the "MOSFET operation" lesson.
export const VTH = 0.5, VMAX = 1.8, KN = 400   // volts, volts, µA/V²
export function drainCurrent(vgs, vds) {
  const vov = vgs - VTH
  if (vov <= 0) return 0
  return vds < vov ? KN * (vov * vds - vds * vds / 2) : KN * vov * vov / 2
}
export const IMAX = drainCurrent(VMAX, VMAX)
export const region = (vgs, vds) => (vgs <= VTH ? 'Cut-off' : vds < vgs - VTH ? 'Linear' : 'Saturation')
