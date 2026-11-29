import { useCallback, useState } from 'react'

export type DescriptionMode = 'symbols' | 'text'

const STORAGE_KEY = 'courseView.descriptionMode'

function readMode(): DescriptionMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'text' ? 'text' : 'symbols'
  } catch {
    return 'symbols'
  }
}

/** Whether descriptions are shown as IOF symbols or as text, remembered between visits */
export function useDescriptionMode(): [DescriptionMode, (mode: DescriptionMode) => void] {
  const [mode, setModeState] = useState<DescriptionMode>(readMode)
  const setMode = useCallback((next: DescriptionMode) => {
    setModeState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage unavailable (e.g. private browsing): keep the choice for this session only
    }
  }, [])
  return [mode, setMode]
}
