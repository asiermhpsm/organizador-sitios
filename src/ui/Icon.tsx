/** Drawings of 24 x 24 used in the interface. */
export const ICONS = {
  add: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
  expand: 'M7 10l5 5 5-5',
  surprise: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
  map: 'M9 5L3.5 7v12L9 17l6 2 5.5-2V5L15 7zM9 5v12M15 7v12',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20.5 20.5',
  filters: 'M4 8h8M18 8h2M4 16h2M12 16h8M15 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM9 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  remove: 'M7 7l10 10M17 7L7 17',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.05 5.9L12 16.9l-5.25 2.8 1.05-5.9L3.5 9.7l5.9-.8z',
  places: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
  ideas: 'M4 9h16v4H4zM5.5 13v7h13v-7M12 9v11M12 9C8.5 9 7 7.8 7 6.2 7 4 10.8 3.5 12 9c1.2-5.5 5-5 5-2.8C17 7.8 15.5 9 12 9z',
  settings: 'M12 5.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
}

const CATEGORY_ICONS: Record<string, string> = {
  restaurant: 'M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M17 21v-8M17 13c-2 0-3-2-3-5s1.5-5 3-5z',
  bar: 'M5 4h14l-7 8zM12 12v8M8 20h8',
  cafe: 'M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5v2.5M12 3.5v2.5',
  bakery: 'M4 12h16l-1.5 8h-13zM5.5 12a3.5 3.5 0 0 1 2-5.5 4.5 4.5 0 0 1 9 0 3.5 3.5 0 0 1 2 5.5M9.5 15v2.5M14.5 15v2.5',
  shop: 'M5 8h14l1 12H4zM8.5 8V7a3.5 3.5 0 0 1 7 0v1',
  market: 'M4 9l1.5-5h13L20 9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9M5.5 12v8h13v-8',
  culture: 'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4',
  nature: 'M12 21v-7M8 14a4.5 4.5 0 0 1-.5-8.6 5.5 5.5 0 0 1 9.6 2A3.5 3.5 0 0 1 16 14zM12 18l3-2',
  route: 'M3 19l6.5-11 4 6.5 2-3L21 19z',
  leisure: 'M9 20V4l8 3.5L9 11M5 20h9',
  event: 'M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8',
}

const OTHER_ICON = 'M6 12h.01M12 12h.01M18 12h.01'

interface IconProps {
  path: string
  filled?: boolean
}

/** Decorative icon in the colour of the text. */
export function Icon({ path, filled = false }: IconProps) {
  return (
    <svg className={filled ? 'icon filled' : 'icon'} viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}

/** Icon of a category; an unknown name shows the one of "Otros". */
export function CategoryIcon({ name }: { name: string }) {
  return <Icon path={CATEGORY_ICONS[name] ?? OTHER_ICON} />
}
