import { Component, type ReactNode } from 'react'

interface MapBoundaryProps {
  children: ReactNode
  /** What is shown instead of the map. By default, an explanation. */
  fallback?: ReactNode
}

/** Keeps the rest of the app working when the map cannot be loaded or drawn. */
export class MapBoundary extends Component<MapBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    if (this.props.fallback !== undefined) return this.props.fallback
    return (
      <p role="alert" className="map-notice">No se ha podido abrir el mapa. Cierra la app y vuelve a abrirla.</p>
    )
  }
}
