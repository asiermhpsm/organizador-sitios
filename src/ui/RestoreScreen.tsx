import type { Backup } from '../domain/backup'
import { countPlaces } from '../domain/describe'

interface RestoreScreenProps {
  backup: Backup
  /** Number of places saved now. */
  currentPlaces: number
  working: boolean
  failure: string
  onRestore: (mode: 'replace' | 'merge') => void
  onCancel: () => void
}

/** Shows what a backup contains and asks how to restore it. */
export function RestoreScreen(props: RestoreScreenProps) {
  const { backup, currentPlaces, working, failure, onRestore, onCancel } = props
  const date = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeStyle: 'short' }).format(backup.createdAt)

  const replace = () => {
    const lost = countPlaces(currentPlaces)
    if (window.confirm(`¿Reemplazar todo? Se borrará lo que tienes ahora (${lost}). No se puede deshacer.`)) {
      onRestore('replace')
    }
  }

  return (
    <main className="stack tab-screen">
      <h1>Restaurar una copia</h1>
      <dl>
        <div><dt>Fecha</dt><dd>{date}</dd></div>
        <div><dt>En la copia</dt><dd>{countPlaces(backup.places.length)}</dd></div>
        <div><dt>Ahora tienes</dt><dd>{countPlaces(currentPlaces)}</dd></div>
      </dl>
      {failure && <p role="alert" className="error">{failure}</p>}
      <section className="field">
        <h2>Mezclar</h2>
        <p className="hint">
          Añade lo que te falte. Si un sitio está en los dos lados, queda el modificado más recientemente. Lo que
          hayas borrado después de hacer la copia volverá a aparecer.
        </p>
        <button type="button" className="secondary" disabled={working} onClick={() => { onRestore('merge') }}>
          Mezclar con lo que tengo
        </button>
      </section>
      <section className="field">
        <h2>Reemplazar</h2>
        <p className="hint">Borra lo que tienes ahora y deja solo lo de la copia.</p>
        <button type="button" className="secondary delete" disabled={working} onClick={replace}>
          Reemplazar todo
        </button>
      </section>
      <button type="button" className="secondary" disabled={working} onClick={onCancel}>Cancelar</button>
    </main>
  )
}
