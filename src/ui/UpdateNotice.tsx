import { useAppUpdate } from '../platform/appUpdate'

interface UpdateNoticeProps {
  /** Hides the notice, because updating would lose what is being written. */
  busy: boolean
}

/** Offers the new version when there is one. */
export function UpdateNotice({ busy }: UpdateNoticeProps) {
  const { available, apply } = useAppUpdate()

  return (
    <div role="status">
      {available && !busy && (
        <div className="update-notice">
          <span>Hay una versión nueva</span>
          <button type="button" onClick={apply}>Actualizar</button>
        </div>
      )}
    </div>
  )
}
