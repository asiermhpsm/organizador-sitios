import { useRef, useState } from 'react'
import { restoreLibrary } from '../data/library'
import { readPhotos } from '../data/photos'
import { createBackup, parseBackup, type Backup, type BackupProblem } from '../domain/backup'
import { toDay } from '../domain/dates'
import { countAll } from '../domain/describe'
import { describeLastCopy } from '../domain/lastCopy'
import { countLibrary, type Library } from '../domain/library'
import { photoIds } from '../domain/photo'
import { useBack } from '../platform/backGesture'
import { saveFile } from '../platform/files'
import { readLastCopy, saveLastCopy } from '../platform/lastCopy'
import { Icon, ICONS } from './Icon'
import { RestoreScreen } from './RestoreScreen'
import { useAction } from './useAction'

const BACKUP_PROBLEMS: Record<BackupProblem, string> = {
  invalid: 'Este archivo no es una copia de Rincones o está dañado. No se ha cambiado nada.',
  newer: 'Esta copia es de una versión más nueva de Rincones. Actualiza la app y vuelve a intentarlo.',
}
const SAVING_FAILURE = 'No se ha podido crear la copia. Inténtalo de nuevo.'

/** Brings a button to the part of the screen that is seen, when it appears. */
const bringIntoView = (button: HTMLButtonElement | null) => { button?.scrollIntoView({ block: 'nearest' }) }

/** Copy ready to be saved, and what it contains in words. */
interface PreparedCopy {
  file: File
  contents: string
  /** When it was prepared, in milliseconds since 1970. */
  at: number
  /** Whether there are photos that it does not have. */
  withoutPhotos: boolean
}

interface SettingsScreenProps {
  library: Library
  onOpenCategories: () => void
  onOpenPlaceList: () => void
  onRestored: () => void
}

/** Settings: categories, list of places for an AI and backups. */
export function SettingsScreen({ library, onOpenCategories, onOpenPlaceList, onRestored }: SettingsScreenProps) {
  const [backup, setBackup] = useState<Backup>()
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState<BackupProblem>()
  const [preparing, setPreparing] = useState(false)
  // Copy that the phone did not let share because preparing it took too long.
  const [prepared, setPrepared] = useState<PreparedCopy>()
  const [lastCopy, setLastCopy] = useState(readLastCopy)
  const { run, working, failure } = useAction()
  const fileInput = useRef<HTMLInputElement>(null)
  useBack(backup ? 1 : 0, () => { setBackup(undefined) })

  const start = (action: () => Promise<void>, error: string) => {
    setMessage('')
    setProblem(undefined)
    void run(action, error)
  }

  const prepare = async (withPhotos: boolean): Promise<PreparedCopy> => {
    const now = new Date()
    const { places, ideas, trips } = library
    const ids = photoIds([...places, ...ideas, ...trips])
    // Nothing is read if there is nothing to read: the share menu must open as soon as possible.
    const photos = withPhotos && ids.length > 0 ? await readPhotos(ids) : []
    const content = createBackup(library, now.getTime(), withPhotos ? photos : undefined)
    // With the same name, it could replace a copy that does have the photos.
    const leftOut = !withPhotos && ids.length > 0
    return {
      file: new File([content], `rincones-${toDay(now)}${leftOut ? '-sin-fotos' : ''}.json`, { type: 'application/json' }),
      contents: `${countAll({ ...countLibrary(library), photos: photos.length })}${leftOut ? ', sin fotos' : ''}`,
      at: now.getTime(),
      withoutPhotos: leftOut,
    }
  }

  const share = async ({ file, contents, at, withoutPhotos }: PreparedCopy) => {
    if (!await saveFile(file)) return
    saveLastCopy({ at, withoutPhotos })
    setLastCopy({ at, withoutPhotos })
    setPrepared(undefined)
    setMessage(`Copia creada con ${contents}.`)
  }

  const save = (withPhotos: boolean) => {
    setPrepared(undefined)
    setPreparing(true)
    start(async () => {
      const copy = await prepare(withPhotos).finally(() => { setPreparing(false) })
      try {
        await share(copy)
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'NotAllowedError')) throw error
        setPrepared(copy)
      }
    }, SAVING_FAILURE)
  }

  const open = (file: File) => {
    setPrepared(undefined)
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
      <button type="button" className="disclosure" onClick={onOpenPlaceList}>
        Lista para la IA
        <Icon path={ICONS.forward} />
      </button>
      <section className="field">
        <h2>Copia de seguridad</h2>
        <p className="hint">
          Tus sitios, tus ideas, sus fotos y tus viajes solo están en este dispositivo: si borras la app, se pierden.
          Guarda la copia en un lugar seguro, porque no va cifrada.
        </p>
        <p className="hint">{describeLastCopy(lastCopy)}</p>
        <button type="button" className="primary" disabled={preparing} onClick={() => { save(true) }}>
          {preparing ? 'Preparando la copia...' : 'Crear una copia'}
        </button>
        <button type="button" className="secondary" disabled={preparing} onClick={() => { save(false) }}>
          Crear una copia sin fotos
        </button>
        <button
          type="button"
          className="secondary"
          disabled={preparing}
          onClick={() => { fileInput.current?.click() }}
        >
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
        <p role="status" className="hint">{prepared ? 'La copia está lista.' : message}</p>
        {prepared && (
          <button
            ref={bringIntoView}
            type="button"
            className="primary"
            onClick={() => { start(() => share(prepared), SAVING_FAILURE) }}
          >
            Guardar la copia
          </button>
        )}
      </section>
      <p className="hint">
        Lista de ciudades de{' '}
        <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a>, con{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noreferrer">
          licencia CC BY 4.0
        </a>. Mapa de países de Natural Earth. Mapa de provincias: obra derivada de BDLJE Continua CC-BY 4.0{' '}
        <a href="https://www.ign.es/" target="_blank" rel="noreferrer">ign.es</a>.
      </p>
    </main>
  )
}
