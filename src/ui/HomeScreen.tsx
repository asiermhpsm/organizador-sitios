import { useState } from 'react'
import { setHome } from '../data/settings'
import type { City } from '../domain/trip'
import { useBack } from '../platform/backGesture'
import { DestinationScreen } from './DestinationScreen'
import { PlaceSearchScreen } from './PlaceSearchScreen'
import { useAction } from './useAction'
import { useCities } from './useCities'

/** Chooses the city where the user lives. */
export function HomeScreen({ onClose }: { onClose: () => void }) {
  const cities = useCities()
  // Text of the town that is being looked for on the Internet.
  const [town, setTown] = useState<string>()
  const { run, failure } = useAction()
  useBack(town === undefined ? 0 : 1, () => { setTown(undefined) })

  const choose = (city: City) => {
    setTown(undefined)
    void run(async () => {
      await setHome(city)
      onClose()
    }, 'No se ha podido guardar. Inténtalo de nuevo.')
  }

  if (town !== undefined) {
    return (
      <PlaceSearchScreen
        initialText={town}
        saving="tu ciudad"
        onChoose={({ name, location, country = '' }) => { choose({ name, location, country }) }}
        onCancel={() => { setTown(undefined) }}
      />
    )
  }
  return (
    <DestinationScreen
      onlyCities
      cities={cities}
      chosen={failure && <p role="alert" className="error">{failure}</p>}
      onAdd={(destination) => { if ('city' in destination) choose(destination.city) }}
      onSearchTown={setTown}
      onDone={onClose}
    />
  )
}
