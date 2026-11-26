import { canOccupy } from './collision'
import type { QuestWorld } from './types'

/** Germ movement and pursuit. Phaser Arcade overlaps handle player contact. */
export function updateEnemies(world: QuestWorld, dt: number) {
  for (const germ of world.germs) {
    germ.phase += dt * 4
    const distance = Math.hypot(world.player.x - germ.x, world.player.y - germ.y)
    const chasing = distance < 235
    const targetX = chasing ? world.player.x : germ.patrolX + Math.cos(world.elapsed * 1.05 + germ.phase) * 78
    const targetY = chasing ? world.player.y : germ.patrolY + Math.sin(world.elapsed * 1.2 + germ.phase) * 58
    const vx = targetX - germ.x, vy = targetY - germ.y
    const length = Math.hypot(vx, vy) || 1
    const speed = germ.speed * (chasing ? 1.18 : 0.72)
    const nextX = germ.x + vx / length * speed * dt
    const nextY = germ.y + vy / length * speed * dt
    if (canOccupy(nextX, germ.y, 19)) germ.x = nextX
    else if (!chasing) germ.patrolX = 500 + Math.random() * 250
    if (canOccupy(germ.x, nextY, 19)) germ.y = nextY
    else if (!chasing) germ.patrolY = 300 + Math.random() * 220
  }
}
