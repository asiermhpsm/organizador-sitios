import type { Backup } from '../domain/backup'
import { countIdeas, countPhotos, countPlaces, countSpots, joinWords } from '../domain/describe'
import type { Library } from '../domain/library'
import { photoIds } from '../domain/photo'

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

  // If only one side has ideas, the other one says that it has none.
  const hasIdeas = backup.ideas.length + current.ideas.length > 0
  const currentPhotos = photoIds([...current.places, ...current.ideas]).length
  // The same with the photos, but a copy can also say nothing about them.
  const hasPhotos = currentPhotos + (backup.photos?.length ?? 0) > 0
  const saysNothing = hasPhotos && !backup.photos
  const describe = ({ places, ideas }: Library, photos: number | undefined) => joinWords([
    countPlaces(places.length),
    ...(hasIdeas ? [countIdeas(ideas.length)] : []),
    ...(hasPhotos && photos !== undefined ? [countPhotos(photos)] : []),
  ])

  const replace = () => {
    const lost = countSpots(current.places.length, current.ideas.length, currentPhotos)
    const kept = saysNothing ? ', salvo las fotos de lo que también esté en la copia' : ''
    if (window.confirm(`¿Reemplazar todo? Se borrará lo que tienes ahora (${lost})${kept}. No se puede deshacer.`)) {
      onRestore('replace')
    }
  }

  return (
    <main className="stack tab-screen">
      <h1>Restaurar una copia</h1>
      <dl>
        <div><dt>Fecha</dt><dd>{date}</dd></div>
        <div><dt>En la copia</dt><dd>{describe(backup, backup.photos?.length)}{saysNothing && ', sin fotos'}</dd></div>
        <div><dt>Ahora tienes</dt><dd>{describe(current, currentPhotos)}</dd></div>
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
          Añade lo que te falte. Si un sitio o una idea está en los dos lados, queda lo modificado más recientemente.
          Lo que hayas borrado después de hacer la copia volverá a aparecer.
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
