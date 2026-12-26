import type { Coordinates } from '../domain/place'
import { toZone, type Zone } from '../domain/zone'
import { DestinationScreen } from './DestinationScreen'
import { useCities } from './useCities'

interface ZoneScreenProps {
  /** Where the user is, if known: what is around goes first. */
  position?: Coordinates
  onChoose: (zone: Zone) => void
  onClose: () => void
}

/** Chooses the zone from which the distances are measured. */
export function ZoneScreen({ position, onChoose, onClose }: ZoneScreenProps) {
  const cities = useCities()
  return (
    <DestinationScreen
      purpose="zone"
      cities={cities}
      near={position}
      onAdd={(destination) => { if ('city' in destination) onChoose(toZone(destination)) }}
      onDone={onClose}
    />
  )
}
