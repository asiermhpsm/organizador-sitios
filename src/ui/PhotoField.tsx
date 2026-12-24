import { useRef } from 'react'
import { MAX_PHOTOS } from '../domain/photo'
import { CATEGORY_ICONS, Icon } from './Icon'
import { PhotoImage } from './PhotoImage'
import type { PhotoDraft } from './usePhotoDraft'

/** Photos of a place or an idea in its form: add, remove and choose the main one. */
export function PhotoField({ draft }: { draft: PhotoDraft }) {
  const { change: { ids, added }, preparing, problem, add, remove, makeMain } = draft
  const fileInput = useRef<HTMLInputElement>(null)

  return (
    <section className="field">
      <h2>Fotos</h2>
      {ids.length > 0 && (
        <ul className="photo-tiles">
          {ids.map((id, i) => {
            const name = ids.length > 1 ? `foto ${String(i + 1)}` : 'foto'
            return (
              <li key={id}>
                <PhotoImage
                  id={id}
                  bytes={added.find((photo) => photo.id === id)?.image}
                  alt={ids.length > 1 ? `Foto ${String(i + 1)}` : 'Foto'}
                />
                {ids.length > 1 && (i === 0 ? (
                  <strong>Principal</strong>
                ) : (
                  <button type="button" aria-label={`Hacer principal la ${name}`} onClick={() => { makeMain(id) }}>
                    Hacer principal
                  </button>
                ))}
                <button type="button" aria-label={`Quitar ${name}`} onClick={() => { remove(id) }}>Quitar</button>
              </li>
            )
          })}
        </ul>
      )}
      {ids.length < MAX_PHOTOS && (
        <button
          type="button"
          className="secondary locate"
          disabled={preparing}
          onClick={() => { fileInput.current?.click() }}
        >
          <Icon path={CATEGORY_ICONS.camera.path} />
          {preparing ? 'Preparando la foto...' : 'Añadir foto'}
        </button>
      )}
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        aria-label="Archivo de la foto"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Allows choosing the same file again.
          event.target.value = ''
          if (file) add(file)
        }}
      />
      {problem && <p role="alert" className="error">{problem}</p>}
    </section>
  )
}
