import { Component, type ReactNode } from 'react'

/** Keeps the rest of the app working when the map cannot be loaded or drawn. */
export class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <p role="alert" className="map-notice">No se ha podido abrir el mapa. Cierra la app y vuelve a abrirla.</p>
    )
  }
}
