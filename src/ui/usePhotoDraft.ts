import { useState } from 'react'
import { addPhoto, makeMainPhoto, MAX_PHOTOS, removePhoto, type Photo, type PhotoChange } from '../domain/photo'
import { reducePhoto } from '../platform/images'

/** Photos of a form, which are not saved until the user saves it. */
export interface PhotoDraft {
  change: PhotoChange
  /** How many there can be. */
  max: number
  /** Whether a chosen photo is still being prepared. */
  preparing: boolean
  problem: string
  add: (file: File) => void
  remove: (id: string) => void
  makeMain: (id: string) => void
  /** Starts again without photos, for something new. */
  clear: () => void
}

/** Keeps the photos of a form, starting with these. `added` has the ones of them that are not saved yet. */
export function usePhotoDraft(ids: string[], added: Photo[] = [], max = MAX_PHOTOS): PhotoDraft {
  const [change, setChange] = useState<PhotoChange>({ ids, added })
  const [preparing, setPreparing] = useState(false)
  const [problem, setProblem] = useState('')

  const add = async (file: File) => {
    setPreparing(true)
    setProblem('')
    try {
      const photo = await reducePhoto(file)
      setChange((current) => addPhoto(current, photo, max))
    } catch {
      setProblem('No se ha podido leer esta foto. Prueba con otra.')
    } finally {
      setPreparing(false)
    }
  }

  return {
    change,
    max,
    preparing,
    problem,
    add: (file) => { void add(file) },
    remove: (id) => { setChange((current) => removePhoto(current, id)) },
    makeMain: (id) => { setChange((current) => makeMainPhoto(current, id)) },
    clear: () => {
      setChange({ ids: [], added: [] })
      setProblem('')
    },
  }
}
