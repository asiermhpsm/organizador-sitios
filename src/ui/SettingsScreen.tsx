import { useRef, useState } from 'react'
import { restoreLibrary } from '../data/library'
import { createBackup, parseBackup, type Backup, type BackupProblem } from '../domain/backup'
import { toDay } from '../domain/dates'
import { countSpots } from '../domain/describe'
import type { Library } from '../domain/library'
import { saveFile } from '../platform/files'
import { Icon, ICONS } from './Icon'
import { RestoreScreen } from './RestoreScreen'
import { useAction } from './useAction'

const BACKUP_PROBLEMS: Record<BackupProblem, string> = {
  invalid: 'Este archivo no es una copia de Rincones o está dañado. No se ha cambiado nada.',
  newer: 'Esta copia es de una versión más nueva de Rincones. Actualiza la app y vuelve a intentarlo.',
}

interface SettingsScreenProps {
  library: Library
  onOpenCategories: () => void
  onRestored: () => void
}

/** Settings: categories and backups. */
export function SettingsScreen({ library, onOpenCategories, onRestored }: SettingsScreenProps) {
  const [backup, setBackup] = useState<Backup>()
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState<BackupProblem>()
  const { run, working, failure } = useAction()
  const fileInput = useRef<HTMLInputElement>(null)

  const start = (action: () => Promise<void>, error: string) => {
    setMessage('')
    setProblem(undefined)
    void run(action, error)
  }

  const save = () => {
    const now = new Date()
    const file = new File(
      [createBackup(library, now.getTime())],
      `rincones-${toDay(now)}.json`,
      { type: 'application/json' },
    )
    start(async () => {
      if (await saveFile(file)) setMessage(`Copia creada con ${countSpots(library.places.length, library.ideas.length)}.`)
    }, 'No se ha podido crear la copia. Inténtalo de nuevo.')
  }

  const open = (file: File) => {
    start(async () => {
      const result = parseBackup(await file.text())
      if ('problem' in result) setProblem(result.problem)
      else setBackup(result.backup)
    }, 'No se ha podido leer el archivo. Inténtalo de nuevo.')
  }

  const restore = (chosen: Backup, mode: 'replace' | 'merge') => {
    start(async () => {
      await restoreLibrary(chosen, mode)
      setBackup(undefined)
      setMessage('Copia restaurada.')
      onRestored()
    }, 'No se ha podido restaurar. No se ha cambiado nada.')
  }

  if (backup) {
    return (
      <RestoreScreen
        backup={backup}
        current={library}
        working={working}
        failure={failure}
        onRestore={(mode) => { restore(backup, mode) }}
        onCancel={() => { setBackup(undefined) }}
      />
    )
  }

  const error = problem ? BACKUP_PROBLEMS[problem] : failure
  return (
    <main className="stack tab-screen">
      <h1>Ajustes</h1>
      <button type="button" className="disclosure" onClick={onOpenCategories}>
        Categorías
        <Icon path={ICONS.forward} />
      </button>
      <section className="field">
        <h2>Copia de seguridad</h2>
        <p className="hint">
          Tus sitios y tus ideas solo están en este dispositivo: si borras la app, se pierden. Guarda la copia en
          un lugar seguro, porque no va cifrada.
        </p>
        <button type="button" className="primary" onClick={save}>Crear una copia</button>
        <button type="button" className="secondary" onClick={() => { fileInput.current?.click() }}>
          Restaurar una copia
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          aria-label="Archivo de la copia"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            // Allows choosing the same file again.
            event.target.value = ''
            if (file) open(file)
          }}
        />
        {error && <p role="alert" className="error">{error}</p>}
        <p role="status" className="hint">{message}</p>
      </section>
    </main>
  )
}
