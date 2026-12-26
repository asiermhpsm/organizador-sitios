import { useEffect, useRef, useState } from 'react'

/**
 * Something that takes a while, with what is told to the user meanwhile. What the user does next wins over it: `begin`
 * returns a function that says whether the answer is still of interest.
 */
export function useRequest<Kind extends string>() {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState<Kind>()
  const latest = useRef(0)

  // An answer that arrives when the screen is closed is no longer of interest.
  useEffect(() => () => { latest.current += 1 }, [])

  const begin = (kind?: Kind, text = '') => {
    latest.current += 1
    const request = latest.current
    setBusy(kind)
    setMessage(text)
    return () => {
      if (request !== latest.current) return false
      setBusy(undefined)
      setMessage('')
      return true
    }
  }

  return { busy, message, setMessage, begin }
}
