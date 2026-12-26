import { setHome } from '../data/settings'
import type { City } from '../domain/trip'
import { DestinationScreen } from './DestinationScreen'
import { useAction } from './useAction'
import { useCities } from './useCities'

/** Chooses the city where the user lives. */
export function HomeScreen({ onClose }: { onClose: () => void }) {
  const cities = useCities()
  const { run, failure } = useAction()

  const choose = (city: City) => {
    void run(async () => {
      await setHome(city)
      onClose()
    }, 'No se ha podido guardar. Inténtalo de nuevo.')
  }

  return (
    <DestinationScreen
      purpose="home"
      cities={cities}
      chosen={failure && <p role="alert" className="error">{failure}</p>}
      onAdd={(destination) => { if ('city' in destination) choose(destination.city) }}
      onDone={onClose}
    />
  )
}
