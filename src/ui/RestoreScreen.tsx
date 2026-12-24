import type { Backup } from '../domain/backup'
import { countAll, countKinds, kindsIn } from '../domain/describe'
import { countLibrary, type Library } from '../domain/library'

interface RestoreScreenProps {
  backup: Backup
  /** What is saved now. */
  current: Library
  working: boolean
  failure: string
  onRestore: (mode: 'replace' | 'merge') => void
  onCancel: () => void
}

/** Shows what a backup contains and asks how to restore it. */
export function RestoreScreen(props: RestoreScreenProps) {
  const { backup, current, working, failure, onRestore, onCancel } = props
  const date = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeStyle: 'short' }).format(backup.createdAt)

  const [copied, saved] = [countLibrary(backup), countLibrary(current)]
  // If only one side has something, such as ideas, the other one says that it has none.
  const kinds = [...new Set(['places' as const, ...kindsIn(copied), ...kindsIn(saved)])]
  // A copy can also say nothing about the photos.
  const saysNothing = kinds.includes('photos') && !backup.photos
  const inCopy = countKinds(copied, saysNothing ? kinds.filter((kind) => kind !== 'photos') : kinds)

  const replace = () => {
    const kept = saysNothing ? ', salvo las fotos de lo que también esté en la copia' : ''
    if (window.confirm(`¿Reemplazar todo? Se borrará lo que tienes ahora (${countAll(saved)})${kept}. No se puede deshacer.`)) {
      onRestore('replace')
    }
  }

  return (
    <main className="stack tab-screen">
      <h1>Restaurar una copia</h1>
      <dl>
        <div><dt>Fecha</dt><dd>{date}</dd></div>
        <div><dt>En la copia</dt><dd>{inCopy}{saysNothing && ', sin fotos'}</dd></div>
        <div><dt>Ahora tienes</dt><dd>{countKinds(saved, kinds)}</dd></div>
      </dl>
      {saysNothing && (
        <p className="hint">
          La copia no lleva fotos: los sitios y las ideas que estén en ella conservan las que tienen ahora.
        </p>
      )}
      {failure && <p role="alert" className="error">{failure}</p>}
      <section className="field">
        <h2>Mezclar</h2>
        <p className="hint">
          Añade lo que te falte. Si algo está en los dos lados, queda lo modificado más recientemente. Lo que hayas borrado
          después de hacer la copia volverá a aparecer.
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
