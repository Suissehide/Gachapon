import { Component, type ReactNode } from 'react'

type Props = { fallback: ReactNode; children: ReactNode }

/**
 * Montre `fallback` si la machine ne se charge pas (fichier introuvable après
 * un déploiement, réseau coupé) : un tirage ne doit jamais dépendre d'un décor.
 */
export class MachineFallback extends Component<Props, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
