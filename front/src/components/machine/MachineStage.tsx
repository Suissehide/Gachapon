import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { forwardRef, useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'

import { useCanvasContextRecovery } from '../../hooks/useCanvasContextRecovery.ts'
import type { CapsuleKind } from './capsule/capsuleConfig'
import { StudioLights } from './StudioLights'
import type { GashaponMachineHandle } from './type/GashaponMachine'
import { CAMERA_TARGET, GashaponMachine } from './type/GashaponMachine'

export type MachineStageHandle = {
  startAnimation: () => Promise<void>
}

// Le zoom pendant le tirage est un transform CSS sur le conteneur (play.tsx),
// pas un dolly caméra : un dolly couperait la machine aux bords du canvas.
export const MachineStage = forwardRef<
  MachineStageHandle,
  { capsuleKind?: CapsuleKind; paused?: boolean }
>(({ capsuleKind = 'classic', paused = false }, ref) => {
  const machineRef = useRef<GashaponMachineHandle>(null)
  const { canvasKey, canvasRef } = useCanvasContextRecovery()

  useImperativeHandle(ref, () => ({
    async startAnimation() {
      await machineRef.current?.startAnimation()
    },
  }))

  return (
    <Canvas
      key={canvasKey}
      ref={canvasRef}
      camera={{ position: [0, 0.55, 4], fov: 36 }}
      frameloop={paused ? 'never' : 'always'}
      shadows
      gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping }}
    >
      <ambientLight intensity={0.55} />
      <directionalLight
        position={[2.5, 5, 4]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-1.4}
        shadow-camera-right={1.4}
        shadow-camera-top={1.6}
        shadow-camera-bottom={-1.4}
        shadow-camera-near={2}
        shadow-camera-far={10}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
        shadow-radius={5}
      />
      <GashaponMachine ref={machineRef} capsuleKind={capsuleKind} />
      <OrbitControls
        makeDefault
        enableZoom={false}
        enablePan={false}
        target={CAMERA_TARGET}
        minPolarAngle={Math.PI * 0.3}
        maxPolarAngle={Math.PI * 0.56}
      />
      <StudioLights intensity={0.9} />
    </Canvas>
  )
})

MachineStage.displayName = 'MachineStage'
