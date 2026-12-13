import { useEffect } from 'react'
import './TiltSurfaces.css'

const selector = [
  '[data-tilt]',
  '.hm4-card', '.hm-fl', '.hm-wc', '.hm-cc', '.hm6-i',
  '.cr-card', '.rm-routine li', '.rm-course',
  '.dt-hero', '.dt-step', '.dt-link',
  '.dbx-hero', '.dbx-stat', '.dbx-card', '.dbx-item', '.dbx-idea', '.dbx-cert',
  '.cv-card', '.lg-card',
].join(',')

export default function TiltSurfaces() {
  useEffect(() => {
    let active = null

    const clear = surface => {
      if (!surface) return
      surface.classList.remove('tilt-active')
      surface.style.removeProperty('--tilt-rx')
      surface.style.removeProperty('--tilt-ry')
      if (active === surface) active = null
    }

    const move = event => {
      if (event.pointerType === 'touch') return
      const surface = event.target instanceof Element ? event.target.closest(selector) : null
      if (active && active !== surface) clear(active)
      if (!surface) return

      const rect = surface.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
      const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
      const angle = surface.dataset.tilt === 'subtle' ? 1.6 : 3.2

      surface.style.setProperty('--tilt-rx', `${((0.5 - y) * angle).toFixed(2)}deg`)
      surface.style.setProperty('--tilt-ry', `${((x - 0.5) * angle).toFixed(2)}deg`)
      surface.classList.add('tilt-surface', 'tilt-active')
      active = surface
    }

    const leave = event => {
      if (!active || !(event.target instanceof Element)) return
      const surface = event.target.closest(selector)
      if (surface === active && !surface.contains(event.relatedTarget)) clear(surface)
    }

    const reset = () => clear(active)
    document.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerout', leave, true)
    window.addEventListener('blur', reset)

    return () => {
      document.removeEventListener('pointermove', move)
      document.removeEventListener('pointerout', leave, true)
      window.removeEventListener('blur', reset)
      reset()
    }
  }, [])

  return null
}
