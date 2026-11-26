import type { QuestWorld } from './types'

export function emitParticles(world: QuestWorld, x: number, y: number, colors: string[], count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = 28 + Math.random() * 90
    world.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.45 + Math.random() * 0.45, color: colors[i % colors.length], size: 3 + Math.random() * 5 })
  }
}

export function updateParticles(world: QuestWorld, dt: number) {
  world.particles = world.particles.filter(particle => particle.life > 0)
  for (const particle of world.particles) {
    particle.life -= dt
    particle.x += particle.vx * dt
    particle.y += particle.vy * dt
    particle.vx *= 0.985
    particle.vy = particle.vy * 0.985 + 20 * dt
  }
}
