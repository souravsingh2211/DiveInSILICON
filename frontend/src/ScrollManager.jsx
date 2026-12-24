import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// Opens every newly visited page at the top. Back/forward keeps the browser's own restored position.
export default function ScrollManager() {
  const { pathname } = useLocation()
  const type = useNavigationType()
  useLayoutEffect(() => { if (type !== 'POP') window.scrollTo(0, 0) }, [pathname, type])
  return null
}
