import { useCallback, useMemo } from 'react'
import { useProgress } from '../ProgressContext'
import { usePractice } from '../practice/usePractice'

/** Is this task of a plan finished? Works with a task or anything that has key and step. */
export function useDone() {
  const { map } = useProgress()
  const { solved } = usePractice()
  const sets = useMemo(() => new Map([...Object.entries(map), ['practice:rtl', solved]].map(([k, v]) => [k, new Set(v)])), [map, solved])
  return useCallback(t => !!sets.get(t.key)?.has(t.step), [sets])
}
