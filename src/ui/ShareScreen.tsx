import { useEffect, useEffectEvent, useState } from 'react'
import { countCities, countContinents, countCountries } from '../domain/describe'
import { summarizeTravels, visitedCountries } from '../domain/travelStats'
import type { Mark, Trip } from '../domain/trip'
import { saveFile } from '../platform/files'
import { createTravelImage } from '../platform/travelImage'
import { useAction } from './useAction'

interface ShareScreenProps {
  trips: Trip[]
  marks: Mark[]
  onClose: () => void
}

/** Shows the picture with the map and the figures before the user shares it. */
export function ShareScreen({ trips, marks, onClose }: ShareScreenProps) {
  // It is ready before the button is pressed: the phone only shares directly after a press.
  const [image, setImage] = useState<{ file: File; url: string }>()
  const [failed, setFailed] = useState(false)
  const { run, working, failure } = useAction()
  const stats = summarizeTravels(trips, marks)
  const title = countCountries(stats.countries)
  const figures = [countContinents(stats.continentCount), countCities(stats.cities)]
  const aside = `${String(stats.percentage)} % del mundo`

  const create = useEffectEvent(() => createTravelImage(visitedCountries(trips, marks), { title, figures, aside }))
  useEffect(() => {
    let open = true
    let url: string | undefined
    create().then((file) => {
      if (!open) return
      url = URL.createObjectURL(file)
      setImage({ file, url })
    }, () => { setFailed(true) })
    return () => {
      open = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [])

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={onClose}>Cerrar</button>
        <h1>Compartir</h1>
        <span />
      </header>
      <main className="stack">
        {failed ? (
          <p role="alert" className="error">No se ha podido crear la imagen. Cierra esta pantalla y vuelve a abrirla.</p>
        ) : (
          <div className="share-image">
            {image
              ? <img src={image.url} alt={`Mapa del mundo con ${[title, ...figures, aside].join(', ')}`} />
              : <p className="hint">Creando la imagen...</p>}
          </div>
        )}
        <p className="hint">Solo lleva tu mapa y tus cifras: ni fechas, ni notas, ni fotos.</p>
        {failure && <p role="alert" className="error">{failure}</p>}
        <button
          type="button"
          className="primary"
          disabled={!image || working}
          onClick={() => {
            if (!image) return
            void run(async () => { await saveFile(image.file) }, 'No se ha podido compartir la imagen. Inténtalo de nuevo.')
          }}
        >
          Compartir imagen
        </button>
      </main>
    </>
  )
}
