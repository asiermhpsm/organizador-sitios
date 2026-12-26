import { formatCoordinates } from '../domain/coordinates'
import { distanceBetween, formatDistance } from '../domain/distance'
import type { Coordinates } from '../domain/place'
import { NEAR_USER_ADVICE, type PlusCodeReading } from '../domain/plusCodeReading'
import { Icon, ICONS } from './Icon'
import { TextField } from './TextField'
import { TownChoice } from './TownChoice'

/** What is known of the location of the shop that has been chosen, and is not saved. */
export interface ShopNote {
  /** Its address, or where the location comes from. Absent if it only has coordinates. */
  title?: string
  detail?: string
  /** The Plus Code where it comes from. */
  reading?: PlusCodeReading
}

interface ShopFieldProps {
  shop: string
  location?: Coordinates
  note?: ShopNote
  /** Where the user is, if known. */
  position?: Coordinates
  /** Whether its name is written here, because it is not known. */
  naming: boolean
  onNameChange: (name: string) => void
  onSearch: () => void
  /** The Plus Code is of another town. */
  onTownChange: (reading: PlusCodeReading) => void
}

/** Where an idea is sold: which shop it is, and how to change it. */
export function ShopField(props: ShopFieldProps) {
  const { shop, location, note, position, naming, onNameChange, onSearch, onTownChange } = props
  const reading = note?.reading
  const distance = location && position && `A ${formatDistance(distanceBetween(position, location))} de ti`
  const where = note?.title ?? (location && formatCoordinates(location))
  const extra = note?.detail ?? distance
  const known = [note?.title, extra].filter(Boolean).join(' · ')
  const details = naming ? extra : known || (location ? 'Con ubicación' : 'Sin ubicación')

  return (
    <section className="field" aria-label="Tienda">
      <h2>Tienda</h2>
      {location || (shop.trim() && !naming)
        ? (
          <div className="location-card">
            <div className="location-row">
              <span className="row-text">
                <span>{naming ? where : shop}</span>
                {' '}
                <span>{details}</span>
              </span>
              <button type="button" aria-label="Cambiar la tienda" onClick={onSearch}>Cambiar</button>
            </div>
          </div>
        )
        : (
          <button type="button" className="secondary locate" onClick={onSearch}>
            <Icon path={ICONS.places} />
            {naming ? 'Añadir ubicación' : 'Añadir tienda'}
          </button>
        )}
      {reading && (
        <div className="location-advice">
          {reading.isNearUser && <p className="hint">{NEAR_USER_ADVICE}</p>}
          <TownChoice reading={reading} near={position} onChange={onTownChange} />
        </div>
      )}
      {naming && (
        <TextField label="Nombre de la tienda" placeholder="Opcional" value={shop} onChange={onNameChange} />
      )}
    </section>
  )
}
