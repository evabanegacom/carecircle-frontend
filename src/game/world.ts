import { updateEnemies } from './enemies'
import { updateParticles } from './effects'
import { updatePlayer } from './player'
import { getMission } from './scene'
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
    failed: world.stage === 'failed',
    timeRemaining: world.timeRemaining === null ? null : Math.ceil(world.timeRemaining),
  }
}

export function updateWorld(world: QuestWorld, dt: number) {
  const delta = Math.min(dt, 0.04)
  world.elapsed += delta
  world.messageTime = Math.max(0, world.messageTime - delta)
  if (!world.started || world.stage === 'failed') return
  if (world.stage === 'collect' && world.timeRemaining !== null && world.items.some(item => !item.collected)) {
    world.timeRemaining = Math.max(0, world.timeRemaining - delta)
    if (world.timeRemaining === 0) {
      world.stage = 'failed'
      world.message = getMission(world.missionId).timeoutMessage || 'The timer ran out. Try again.'
      world.messageTime = 7
      return
    }
  }
  if (world.stage === 'complete') world.victoryTime += delta

  updatePlayer(world, delta)
  if (world.stage === 'collect' || world.stage === 'treat') {
    updateEnemies(world, delta)
  }
  updateParticles(world, delta)
}
