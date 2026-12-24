import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import {
  forwardRef,
  type Ref,
  Suspense,
  useDeferredValue,
  useImperativeHandle,
  useRef,
} from 'react'
import * as THREE from 'three'

import { useCanvasContextRecovery } from '../../hooks/useCanvasContextRecovery.ts'
import type { CapsuleKind } from './capsule/capsuleConfig'
import { MachineFallback } from './MachineFallback'
import { MACHINE_REGISTRY, type MachineId } from './machineRegistry'
import { StudioLights } from './StudioLights'
import { CAMERA_TARGET, type MachineHandle } from './type/shared/machineRun'

export type MachineStageHandle = {
  startAnimation: () => Promise<void>
}

/** À monter dans le canvas : la machine affichée reste en place jusqu'à ce que
 *  la nouvelle soit chargée, sans passer par une scène vide. */
function CurrentMachine({
  machine,
  capsuleKind,
  machineRef,
}: {
  machine: MachineId
  capsuleKind: CapsuleKind
  machineRef: Ref<MachineHandle>
}) {
  const shown = useDeferredValue(machine)
  const Machine = MACHINE_REGISTRY[shown].component
  const BaseMachine = MACHINE_REGISTRY.gashapon.component
  return (
    <MachineFallback
      key={shown}
      fallback={
        BaseMachine && (
          <BaseMachine ref={machineRef} capsuleKind={capsuleKind} />
        )
      }
    >
      {Machine && <Machine ref={machineRef} capsuleKind={capsuleKind} />}
    </MachineFallback>
  )
}

// Le zoom pendant le tirage est un transform CSS sur le conteneur (play.tsx),
// pas un dolly caméra : un dolly couperait la machine aux bords du canvas.
export const MachineStage = forwardRef<
  MachineStageHandle,
  { machine?: MachineId; capsuleKind?: CapsuleKind; paused?: boolean }
>(({ machine = 'gashapon', capsuleKind = 'classic', paused = false }, ref) => {
  const machineRef = useRef<MachineHandle>(null)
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
      <Suspense fallback={null}>
        <CurrentMachine
          machine={machine}
          capsuleKind={capsuleKind}
          machineRef={machineRef}
        />
      </Suspense>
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
