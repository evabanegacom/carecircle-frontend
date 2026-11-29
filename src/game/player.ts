import { canPlayerOccupy } from './collision'
import { emitParticles } from './effects'
import type { QuestWorld } from './types'

export function updatePlayer(world: QuestWorld, dt: number) {
  const { player } = world
  player.invulnerable = Math.max(0, player.invulnerable - dt)
  player.damageFlash = Math.max(0, player.damageFlash - dt)
  player.collectFlash = Math.max(0, player.collectFlash - dt)
  if (world.stage !== 'collect' && world.stage !== 'treat') return

  let dx = Number(world.keys.has('right')) - Number(world.keys.has('left'))
  let dy = Number(world.keys.has('down')) - Number(world.keys.has('up'))
  if (dx === 0 && dy === 0) {
    player.walkTime += dt * 2.4
    return
  }
  const magnitude = Math.hypot(dx, dy)
  dx /= magnitude; dy /= magnitude
  const speed = world.running ? 310 : 205
  const nextX = player.x + dx * speed * dt
  const nextY = player.y + dy * speed * dt
  if (canPlayerOccupy(nextX, player.y)) player.x = nextX
  if (canPlayerOccupy(player.x, nextY)) player.y = nextY
  player.walkTime += dt * (world.running ? 15 : 10)
  player.direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')
  // A steady, readable trail gives every run a clear sense of movement.
  if (Math.random() < dt * (world.running ? 20 : 8)) emitParticles(world, player.x, player.y + 19, ['#fff7e8', '#f5d9be', '#ffffff'], world.running ? 2 : 1)
}
