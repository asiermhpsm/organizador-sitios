import { useAppUpdate } from '../platform/appUpdate'

/** Offers the new version when there is one. */
export function UpdateNotice() {
  const { available, apply } = useAppUpdate()

  return (
    <div role="status">
      {available && (
        <div className="update-notice">
          <span>Hay una versión nueva</span>
          <button type="button" onClick={apply}>Actualizar</button>
        </div>
      )}
    </div>
  )
}
