import { useState } from 'react'

/** Runs what changes the saved data, and tells whether it is working or why it failed. */
export function useAction() {
  const [working, setWorking] = useState(false)
  const [failure, setFailure] = useState('')

  const run = async (action: () => Promise<void>, message: string) => {
    setWorking(true)
    setFailure('')
    try {
      await action()
    } catch {
      setFailure(message)
    } finally {
      setWorking(false)
    }
  }

  return { run, working, failure }
}
