import { useState } from 'react'
import { TabBar, type TabId } from './TabBar'
import { UpdateNotice } from './UpdateNotice'

const SCREENS: Record<TabId, { title: string; text: string }> = {
  places: { title: 'Sitios', text: 'Próximamente: aquí verás los sitios que guardes.' },
  ideas: { title: 'Ideas', text: 'Próximamente: regalos y webs que quieras recordar.' },
  settings: { title: 'Ajustes', text: 'Próximamente: categorías y copias de seguridad.' },
}

/** Application shell: current screen, update notice and bottom bar. */
export function App() {
  const [tab, setTab] = useState<TabId>('places')
  const { title, text } = SCREENS[tab]

  return (
    <div className="app">
      <main>
        <h1>{title}</h1>
        <p>{text}</p>
      </main>
      <UpdateNotice />
      <TabBar current={tab} onChange={setTab} />
    </div>
  )
}
