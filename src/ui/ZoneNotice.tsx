import { describeZone, type Zone } from '../domain/zone'

interface ZoneNoticeProps {
  zone: Zone
  onLeave: () => void
}

/** Says that the distances are not from where the user is, and lets them go back to that. */
export function ZoneNotice({ zone, onLeave }: ZoneNoticeProps) {
  return (
    <div className="location-notice">
      <p>Distancias desde {describeZone(zone)}</p>
      <button type="button" onClick={onLeave}>Volver a mi ubicación</button>
    </div>
  )
}
