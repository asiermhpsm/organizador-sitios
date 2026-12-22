/** Sections reachable from the bottom bar. */
export type TabId = 'places' | 'ideas' | 'settings'

const TABS: { id: TabId; label: string; icon: string }[] = [
  {
    id: 'places',
    label: 'Sitios',
    icon: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
  },
  {
    id: 'ideas',
    label: 'Ideas',
    icon: 'M4 9h16v4H4zM5.5 13v7h13v-7M12 9v11M12 9C8.5 9 7 7.8 7 6.2 7 4 10.8 3.5 12 9c1.2-5.5 5-5 5-2.8C17 7.8 15.5 9 12 9z',
  },
  {
    id: 'settings',
    label: 'Ajustes',
    icon: 'M12 5.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
  },
]

interface TabBarProps {
  current: TabId
  onChange: (tab: TabId) => void
}

/** Bottom navigation bar. */
export function TabBar({ current, onChange }: TabBarProps) {
  return (
    <nav className="tab-bar" aria-label="Principal">
      {TABS.map(({ id, label, icon }) => (
        <button
          key={id}
          type="button"
          aria-current={id === current ? 'page' : undefined}
          onClick={() => { onChange(id) }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={icon} />
          </svg>
          {label}
        </button>
      ))}
    </nav>
  )
}
