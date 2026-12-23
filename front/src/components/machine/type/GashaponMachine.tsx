import { createGashapon } from './gashapon/createGashapon'
import { GashaponBody } from './gashapon/GashaponBody'
import { GLOBE_R, GLOBE_Y } from './gashapon/machineAnim'

export const GashaponMachine = createGashapon({
  Body: GashaponBody,
  tank: { y: GLOBE_Y, r: GLOBE_R },
  lamp: { position: [0, 0.85, 0.1], color: '#a78bfa' },
})
