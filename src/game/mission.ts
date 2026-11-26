import { HANDWASH_LESSON } from './education'
import { emitParticles } from './effects'
import { SINK } from './scene'
import type { Direction, QuestWorld } from './types'

export function pressDirection(world: QuestWorld, direction: Direction) {
  if (!world.started || world.stage !== 'wash') return
  const step = HANDWASH_LESSON[world.washStep]
  if (!step) return
  if (step.direction !== direction) {
    const labels = { up: '↑ up', down: '↓ down', left: '← left', right: '→ right' }
    world.message = `Try ${labels[step.direction]} for this step.`
    world.messageTime = 1.7
    return
  }

  emitParticles(world, SINK.x + (Math.random() - 0.5) * 46, SINK.y - 4, ['#76c8e4', '#fff2cb', '#ffad9c'], 8)
  world.washStep += 1
  if (world.washStep >= HANDWASH_LESSON.length) {
    world.stage = 'complete'
    world.score += 250
    world.victoryTime = 0
    world.message = 'Beautifully done! Clean hands help keep germs away.'
    world.messageTime = 6
    emitParticles(world, SINK.x, SINK.y - 12, ['#ffd166', '#ff8fa3', '#78cfb0', '#8cc8ee'], 46)
    return
  }
  world.message = HANDWASH_LESSON[world.washStep].hint
  world.messageTime = 3.2
}

export function interactWithSink(world: QuestWorld) {
  if (!world.started || world.stage !== 'collect') return
  if (world.items.some(item => !item.collected)) {
    world.message = 'Kemi still needs all five supplies. Finish the kit first.'
    world.messageTime = 2.5
    return
  }
  if (Math.hypot(world.player.x - SINK.x, world.player.y - SINK.y) > 82) {
  world.message = 'Follow the arrow to the sink, then press E to begin handwashing.'
    world.messageTime = 2.5
    return
  }
  world.stage = 'wash'
  world.washStep = 0
  world.message = HANDWASH_LESSON[0].hint
  world.messageTime = 5
  world.player.direction = 'up'
  world.keys.clear()
}
