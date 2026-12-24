import { Icon, ICONS } from './Icon'

/** Sections reachable from the bottom bar. */
export type TabId = 'places' | 'trips' | 'ideas' | 'settings'

const TABS: { id: TabId; label: string }[] = [
  { id: 'places', label: 'Sitios' },
  { id: 'trips', label: 'Viajes' },
  { id: 'ideas', label: 'Ideas' },
  { id: 'settings', label: 'Ajustes' },
]

/** Name of the button to add in each tab. */
const ADD_LABELS: Record<TabId, string> = {
  places: 'Añadir sitio', trips: 'Añadir viaje', ideas: 'Añadir idea', settings: 'Añadir sitio',
}

interface TabBarProps {
  current: TabId
  onChange: (tab: TabId) => void
  onAdd: () => void
}

/** Bottom navigation bar, with the button to add something: a trip or an idea from their tabs and a place from the others. */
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
      <button
        type="button"
        className="add"
        aria-label={ADD_LABELS[current]}
        onClick={onAdd}
      >
        <Icon path={ICONS.add} />
      </button>
    </nav>
  )
}
