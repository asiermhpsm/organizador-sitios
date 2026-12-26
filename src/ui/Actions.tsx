import { Icon } from './Icon'

interface ActionProps {
  icon: string
  title: string
  detail?: string
}

/** Contents of a row that does something. */
function ActionText({ icon, title, detail }: ActionProps) {
  return (
    <>
      <Icon path={icon} />
      <span className="row-text">
        <span>{title}</span>
        {' '}
        {detail && <span>{detail}</span>}
      </span>
    </>
  )
}

/** Row that does something, with what it is for. */
export function Action({ onPress, disabled, ...text }: ActionProps & { onPress: () => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onPress}>
      <ActionText {...text} />
    </button>
  )
}

/** Row that opens another app. */
export function ActionLink({ href, onPress, ...text }: ActionProps & { href: string; onPress: () => void }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" onClick={onPress}>
      <ActionText {...text} />
    </a>
  )
}
