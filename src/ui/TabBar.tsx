import { Icon, ICONS } from './Icon'

/** Sections reachable from the bottom bar. */
export type TabId = 'places' | 'ideas' | 'settings'

const TABS: { id: TabId; label: string }[] = [
  { id: 'places', label: 'Sitios' },
  { id: 'ideas', label: 'Ideas' },
  { id: 'settings', label: 'Ajustes' },
]

interface TabBarProps {
  current: TabId
  onChange: (tab: TabId) => void
  onAdd: () => void
}

/** Bottom navigation bar, with the button to add a place. */
export function TabBar({ current, onChange, onAdd }: TabBarProps) {
  return (
    <nav className="tab-bar" aria-label="Principal">
      {TABS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-current={id === current ? 'page' : undefined}
          onClick={() => { onChange(id) }}
        >
          <Icon path={ICONS[id]} />
          {label}
        </button>
      ))}
      <button type="button" className="add" aria-label="Añadir sitio" onClick={onAdd}>
        <Icon path={ICONS.add} />
      </button>
    </nav>
  )
}
