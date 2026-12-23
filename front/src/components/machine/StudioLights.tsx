import { Environment, Lightformer } from '@react-three/drei'

// Éclairage studio construit dans la scène (panneaux lumineux captés une fois
// en environnement) : reflets nets sur le plastique et le verre, sans aller
// chercher de HDR sur un CDN — hors ligne ou CDN bloqué, un preset distant
// ferait planter tout le canvas.
export function StudioLights({ intensity = 1 }: { intensity?: number }) {
  return (
    <Environment resolution={128} frames={1} environmentIntensity={intensity}>
      <color attach="background" args={['#5a5468']} />
      {/* Grande boîte à lumière au-dessus : le reflet allongé du haut */}
      <Lightformer
        form="rect"
        intensity={5}
        position={[0, 5, 1]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[6, 3, 1]}
      />
      {/* Fenêtre avant gauche, contre-jours froid et chaud */}
      <Lightformer
        form="rect"
        intensity={3.4}
        position={[-3.4, 2, 4]}
        scale={[1.5, 2.8, 1]}
        target={[0, 0, 0]}
      />
      <Lightformer
        form="rect"
        intensity={2}
        color="#bcd3ff"
        position={[5, 0.5, -1]}
        scale={[1.2, 5, 1]}
        target={[0, 0, 0]}
      />
      <Lightformer
        form="rect"
        intensity={1.6}
        color="#ffd2a1"
        position={[-5, 0, -2]}
        scale={[1.2, 5, 1]}
        target={[0, 0, 0]}
      />
    </Environment>
  )
}
