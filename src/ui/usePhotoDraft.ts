import { useState } from 'react'
import { addPhoto, makeMainPhoto, removePhoto, type PhotoChange } from '../domain/photo'
import { reducePhoto } from '../platform/images'

/** Photos of a form, which are not saved until the user saves it. */
export interface PhotoDraft {
  change: PhotoChange
  /** Whether a chosen photo is still being prepared. */
  preparing: boolean
  problem: string
  add: (file: File) => void
  remove: (id: string) => void
  makeMain: (id: string) => void
}

/** Keeps the photos of a form, starting with the saved ones. */
export function usePhotoDraft(saved: string[] = []): PhotoDraft {
  const [change, setChange] = useState<PhotoChange>({ ids: saved, added: [] })
  const [preparing, setPreparing] = useState(false)
  const [problem, setProblem] = useState('')

  const add = async (file: File) => {
    setPreparing(true)
    setProblem('')
    try {
      const photo = await reducePhoto(file)
      setChange((current) => addPhoto(current, photo))
    } catch {
      setProblem('No se ha podido leer esta foto. Prueba con otra.')
    } finally {
      setPreparing(false)
    }
  }

  return {
    change,
    preparing,
    problem,
    add: (file) => { void add(file) },
    remove: (id) => { setChange((current) => removePhoto(current, id)) },
    makeMain: (id) => { setChange((current) => makeMainPhoto(current, id)) },
  }
}
