/** Drawings of 24 x 24 used in the interface. */
export const ICONS = {
  add: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  expand: 'M7 10l5 5 5-5',
  surprise: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
  list: 'M4 7h16M4 12h16M4 17h16',
  locate: 'M20 4L4 11l7 2 2 7z',
  map: 'M9 5L3.5 7v12L9 17l6 2 5.5-2V5L15 7zM9 5v12M15 7v12',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20.5 20.5',
  filters: 'M4 8h8M18 8h2M4 16h2M12 16h8M15 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM9 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  enlarge: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  play: 'M8 5.5v13l10-6.5z',
  pause: 'M9 6v12M15 6v12',
  check: 'M6.5 12.5l3.5 3.5 7.5-8',
  remove: 'M7 7l10 10M17 7L7 17',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.05 5.9L12 16.9l-5.25 2.8 1.05-5.9L3.5 9.7l5.9-.8z',
  places: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
  trips: 'M4 8h16v11H4zM9 8V5h6v3M8 8v11M16 8v11',
  ideas: 'M4 9h16v4H4zM5.5 13v7h13v-7M12 9v11M12 9C8.5 9 7 7.8 7 6.2 7 4 10.8 3.5 12 9c1.2-5.5 5-5 5-2.8C17 7.8 15.5 9 12 9z',
  settings: 'M12 5.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
}

/** Drawings for the categories. The key is saved in the phone: never change it. */
export const CATEGORY_ICONS: Record<string, { label: string; path: string }> = {
  restaurant: { label: 'Cubiertos', path: 'M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M17 21v-8M17 13c-2 0-3-2-3-5s1.5-5 3-5z' },
  bar: { label: 'Copa', path: 'M5 4h14l-7 8zM12 12v8M8 20h8' },
  cafe: { label: 'Taza', path: 'M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5v2.5M12 3.5v2.5' },
  bakery: { label: 'Magdalena', path: 'M4 12h16l-1.5 8h-13zM5.5 12a3.5 3.5 0 0 1 2-5.5 4.5 4.5 0 0 1 9 0 3.5 3.5 0 0 1 2 5.5M9.5 15v2.5M14.5 15v2.5' },
  shop: { label: 'Bolsa', path: 'M5 8h14l1 12H4zM8.5 8V7a3.5 3.5 0 0 1 7 0v1' },
  market: { label: 'Puesto de mercado', path: 'M4 9l1.5-5h13L20 9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9M5.5 12v8h13v-8' },
  culture: { label: 'Película', path: 'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4' },
  nature: { label: 'Árbol', path: 'M12 21v-7M8 14a4.5 4.5 0 0 1-.5-8.6 5.5 5.5 0 0 1 9.6 2A3.5 3.5 0 0 1 16 14zM12 18l3-2' },
  route: { label: 'Montañas', path: 'M3 19l6.5-11 4 6.5 2-3L21 19z' },
  leisure: { label: 'Bandera', path: 'M9 20V4l8 3.5L9 11M5 20h9' },
  event: { label: 'Destello', path: 'M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8' },
  bed: { label: 'Cama', path: 'M3 6v13M3 16h18v3M21 16v-2a3 3 0 0 0-3-3h-7v5M7 9.5a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z' },
  beach: { label: 'Sombrilla', path: 'M12 4a8.5 8.5 0 0 0-8.5 8h17A8.5 8.5 0 0 0 12 4zM12 4c-2 2-3 5-3 8M12 4c2 2 3 5 3 8M12 12v8M6 20h12' },
  binoculars: { label: 'Prismáticos', path: 'M6.7 12.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zM17.3 12.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zM3.7 14.8L6 6.5C6.4 5 9.5 5 9.5 6.5V14.4M20.3 14.8L18 6.5C17.6 5 14.5 5 14.5 6.5v7.9M9.5 9.5h5M9.7 14.5h4.6' },
  music: { label: 'Nota musical', path: 'M9 18V5.5l10-2V16M6.5 15.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM16.5 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z' },
  book: { label: 'Libro', path: 'M12 6.5C10 5 7 4.5 3.5 4.5V18c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5C17 4.5 14 5 12 6.5zM12 6.5V20' },
  beer: { label: 'Jarra de cerveza', path: 'M5.5 9h10v11h-10zM15.5 11.5h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M5.5 9a2.5 2.5 0 0 1 .8-4.8 3.5 3.5 0 0 1 6-.4A2.8 2.8 0 0 1 15.5 9M9 12.5v4M12 12.5v4' },
  iceCream: { label: 'Helado', path: 'M7 11l5 10 5-10zM7 11a5 5 0 1 1 10 0' },
  monument: { label: 'Monumento', path: 'M3.5 9L12 4l8.5 5zM6 9v8M10 9v8M14 9v8M18 9v8M4 17h16M3 20h18' },
  heart: { label: 'Corazón', path: 'M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z' },
  paw: { label: 'Huella', path: 'M12 12c-2.5 0-5 2.8-5 5.2 0 1.6 1.2 2.3 2.5 2.3 1 0 1.6-.5 2.5-.5s1.5.5 2.5.5c1.3 0 2.5-.7 2.5-2.3 0-2.4-2.5-5.2-5-5.2zM5 9.5a1.5 1.8 0 1 0 0 3.6 1.5 1.8 0 0 0 0-3.6zM19 9.5a1.5 1.8 0 1 0 0 3.6 1.5 1.8 0 0 0 0-3.6zM9.3 4.5a1.5 1.9 0 1 0 0 3.8 1.5 1.9 0 0 0 0-3.8zM14.7 4.5a1.5 1.9 0 1 0 0 3.8 1.5 1.9 0 0 0 0-3.8z' },
  camera: { label: 'Cámara de fotos', path: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z' },
  car: { label: 'Coche', path: 'M4 17v-4.5L6 7h12l2 5.5V17zM4 12.5h16M6 17v2.5M18 17v2.5M7.5 15h.01M16.5 15h.01' },
  other: { label: 'Tres puntos', path: 'M6 12h.01M12 12h.01M18 12h.01' },
}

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
  return <Icon path={(Object.hasOwn(CATEGORY_ICONS, name) ? CATEGORY_ICONS[name] : CATEGORY_ICONS.other).path} />
}
