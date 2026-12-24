import { useEffect, useRef, useState } from 'react'

/** Loads and starts a 3D scene once its box is close to the screen. status: 'wait', 'ready' or 'failed'. */
export function useScene(start) {
  const box = useRef(null), scene = useRef(null), begin = useRef(start)
  const [status, setStatus] = useState('wait')
  useEffect(() => { begin.current = start })
  useEffect(() => {
    let live = true
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      begin.current(box.current, () => live)
        .then(s => { if (!live) { s?.dispose(); return } scene.current = s; setStatus('ready') })
        .catch(() => { if (live) setStatus('failed') })
    }, { rootMargin: '500px' })
    io.observe(box.current)
    return () => { live = false; io.disconnect(); scene.current?.dispose(); scene.current = null }
  }, [])
  return { box, scene, status }
}
