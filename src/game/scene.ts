import type { Collectible, Germ, QuestWorld } from './types'

export const GAME_WIDTH = 960
export const GAME_HEIGHT = 600
export const SINK = { x: 812, y: 455 }
export const PLAYER_START = { x: 450, y: 440 }

export function createWorld(): QuestWorld {
  const items: Collectible[] = [
    { id: 'soap', label: 'Soap bar', x: 328, y: 338, collected: false, phase: 0.3 },
    { id: 'towel', label: 'Clean towel', x: 668, y: 501, collected: false, phase: 1.3 },
    { id: 'brush', label: 'Rose soap', x: 349, y: 486, collected: false, phase: 2.1 },
    { id: 'wash', label: 'Hand wash', x: 715, y: 344, collected: false, phase: 2.8 },
    { id: 'sanitizer', label: 'Hygiene bottle', x: 538, y: 410, collected: false, phase: 3.5 },
  ]
  const germs: Germ[] = [
    { x: 310, y: 421, speed: 72, phase: 0.4, patrolX: 314, patrolY: 416 },
    { x: 692, y: 319, speed: 66, phase: 2.4, patrolX: 680, patrolY: 350 },
    { x: 559, y: 515, speed: 60, phase: 4.3, patrolX: 544, patrolY: 520 },
  ]
  return {
    started: false,
    player: { ...PLAYER_START, direction: 'right', walkTime: 0, invulnerable: 0, damageFlash: 0, collectFlash: 0 },
    keys: new Set(), running: false, germs, items, particles: [], score: 0, health: 3,
    stage: 'collect', washStep: 0,
    message: 'Collect five hygiene supplies, then make your way to the sink.', messageTime: 5,
    elapsed: 0, victoryTime: 0,
  }
}
