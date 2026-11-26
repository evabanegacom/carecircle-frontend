import { updateEnemies } from './enemies'
import { updateParticles } from './effects'
import { updatePlayer } from './player'
import type { QuestSnapshot, QuestWorld } from './types'

export function snapshot(world: QuestWorld): QuestSnapshot {
  return {
    started: world.started,
    collected: world.items.filter(item => item.collected).length,
    score: world.score,
    health: world.health,
    stage: world.stage,
    washStep: world.washStep,
    message: world.message,
    messageTime: world.messageTime,
    complete: world.stage === 'complete',
  }
}

export function updateWorld(world: QuestWorld, dt: number) {
  const delta = Math.min(dt, 0.04)
  world.elapsed += delta
  world.messageTime = Math.max(0, world.messageTime - delta)
  if (!world.started) return
  if (world.stage === 'complete') world.victoryTime += delta

  updatePlayer(world, delta)
  if (world.stage === 'collect') {
    updateEnemies(world, delta)
  }
  updateParticles(world, delta)
}
