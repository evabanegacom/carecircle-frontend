import { emitParticles } from './effects'
import { getMission } from './scene'
import type { Direction, QuestWorld } from './types'

export function pressDirection(world: QuestWorld, direction: Direction) {
  if (!world.started || (world.stage !== 'wash' && world.stage !== 'treat')) return
  const mission = getMission(world.missionId)
  if (world.stage === 'treat' && Math.hypot(world.player.x - mission.goal.x, world.player.y - mission.goal.y) > (mission.interactionRadius ?? 82)) return
  const step = mission.lesson[world.washStep]
  if (!step) return
  if (step.direction !== direction) {
    const labels = { up: '↑ up', down: '↓ down', left: '← left', right: '→ right' }
    world.message = `Try ${labels[step.direction]} for this step.`
    world.messageTime = 1.7
    return
  }

  const goal = mission.goal
  emitParticles(world, goal.x + (Math.random() - 0.5) * 46, goal.y - 4, ['#76c8e4', '#fff2cb', '#ffad9c'], 8)
  world.washStep += 1
  if (world.washStep >= mission.lesson.length) {
    world.stage = 'complete'
    world.score += 250
    world.victoryTime = 0
    world.message = mission.celebration
    world.messageTime = 6
    emitParticles(world, goal.x, goal.y - 12, ['#ffd166', '#ff8fa3', '#78cfb0', '#8cc8ee'], 46)
    return
  }
  world.message = mission.lesson[world.washStep].hint
  world.messageTime = 3.2
}

export function interactWithGoal(world: QuestWorld) {
  const mission = getMission(world.missionId)
  if (!world.started || world.stage !== 'collect') return
  if (world.items.some(item => !item.collected)) {
    world.message = 'Kemi still needs all five items. Finish collecting them first.'
    world.messageTime = 2.5
    return
  }
  if (Math.hypot(world.player.x - mission.goal.x, world.player.y - mission.goal.y) > (mission.interactionRadius ?? 82)) {
  world.message = `Follow the arrow to the ${mission.goalName}, then press E to begin.`
    world.messageTime = 2.5
    return
  }
  world.stage = mission.finalStage ?? 'wash'
  world.washStep = 0
  world.message = mission.lessonIntro
  world.messageTime = 5
  world.player.direction = 'up'
  world.keys.clear()
}
