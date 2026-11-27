export type Direction = 'up' | 'down' | 'left' | 'right'
import type { MissionId } from './scene'
export type QuestStage = 'collect' | 'wash' | 'treat' | 'complete' | 'failed'
export type Collectible = {
  id: string
  label: string
  x: number
  y: number
  collected: boolean
  phase: number
}

export type Germ = {
  x: number
  y: number
  speed: number
  phase: number
  patrolX: number
  patrolY: number
}

export type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }

export type QuestWorld = {
  missionId: MissionId
  started: boolean
  player: { x: number; y: number; direction: Direction; walkTime: number; invulnerable: number; damageFlash: number; collectFlash: number }
  keys: Set<Direction>
  running: boolean
  germs: Germ[]
  items: Collectible[]
  particles: Particle[]
  score: number
  health: number
  stage: QuestStage
  washStep: number
  message: string
  messageTime: number
  elapsed: number
  victoryTime: number
  timeRemaining: number | null
}

export type QuestSnapshot = {
  started: boolean
  collected: number
  score: number
  health: number
  stage: QuestStage
  washStep: number
  message: string
  messageTime: number
  complete: boolean
  failed: boolean
  timeRemaining: number | null
}
