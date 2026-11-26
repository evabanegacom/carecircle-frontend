import Phaser from 'phaser'
import type { MutableRefObject } from 'react'
import { emitParticles } from './effects'
import { QUEST_SCRIPT } from './education'
import { interactWithSink, pressDirection } from './mission'
import { GAME_HEIGHT, GAME_WIDTH, PLAYER_START } from './scene'
import { updateWorld } from './world'
import type { Direction, Particle, QuestWorld } from './types'

const FILES = {
  bathroom: 'bathroom.svg', sink: 'sink.svg', germ: 'germ.svg',
  girl: 'girl.svg', girlBack: 'girl-back.svg', girlSide: 'girl-side.svg', girlRun: 'girl-run.png',
  soap: 'soap-bar.png', towel: 'folded-towel.png', brush: 'soap-bar-pink.png',
  wash: 'handwash-bottle.png', sanitizer: 'hygiene-bottle.png',
} as const
const asset = (file: string) => `/game-assets/${file}`

/** Phaser owns the animation loop, render list, tweens, cameras, and Arcade overlap events. */
export class PhaserQuestScene extends Phaser.Scene {
  private worldRef: MutableRefObject<QuestWorld>
  private pausedRef: MutableRefObject<boolean>
  private onSnapshot: (world: QuestWorld) => void
  private onReady: (scene: PhaserQuestScene) => void
  private player!: Phaser.GameObjects.Image
  private playerSensor!: Phaser.GameObjects.Zone
  private germSprites: Phaser.GameObjects.Image[] = []
  private germSensors: Phaser.GameObjects.Zone[] = []
  private itemSprites = new Map<string, Phaser.GameObjects.Image>()
  private itemSensors = new Map<string, Phaser.GameObjects.Zone>()
  private particleViews = new Map<Particle, Phaser.GameObjects.Arc>()
  private lastSnapshot = 0

  constructor(worldRef: MutableRefObject<QuestWorld>, pausedRef: MutableRefObject<boolean>, onSnapshot: (world: QuestWorld) => void, onReady: (scene: PhaserQuestScene) => void) {
    super({ key: 'PeerCareHealthQuest' })
    this.worldRef = worldRef
    this.pausedRef = pausedRef
    this.onSnapshot = onSnapshot
    this.onReady = onReady
  }

  preload() {
    for (const [key, file] of Object.entries(FILES)) {
      const url = asset(file)
      if (file.endsWith('.svg')) this.load.svg(key, url, { scale: 2 })
      else this.load.image(key, url)
    }
  }

  create() {
    const world = this.worldRef.current
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bathroom').setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(0)

    // Gentle room motion and a pulsing target help the player read the scene at a glance.
    for (let index = 0; index < 9; index++) {
      const x = 46 + ((index * 113) % 860)
      const bubble = this.add.circle(x, 580 + index * 41, 4 + index % 3, 0xffffff, 0.46).setStrokeStyle(1, 0xe8ffff, 0.85).setDepth(2)
      this.tweens.add({ targets: bubble, y: 228 - index * 31, x: x + (index % 2 ? 26 : -22), alpha: 0.12, duration: 4700 + index * 230, delay: index * 280, repeat: -1, yoyo: false, onRepeat: () => { bubble.y = 590; bubble.x = x } })
    }
    const ring = this.add.ellipse(812, 455, 210, 84, 0xffed91, 0.18).setStrokeStyle(7, 0xffea68, 0.95).setDepth(3)
    this.tweens.add({ targets: ring, scale: 1.16, alpha: 0.48, duration: 760, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    const arrow = this.add.text(812, 398, '⬇', { fontFamily: 'system-ui', fontSize: '54px', color: '#5ed34f', stroke: '#faffd7', strokeThickness: 7 }).setOrigin(.5).setDepth(30)
    this.tweens.add({ targets: arrow, y: 392, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.inOut' })

    this.add.image(812, 466, 'sink').setDisplaySize(220, 124).setDepth(6)
    this.player = this.add.image(world.player.x, world.player.y, 'girlRun').setOrigin(.5, 1).setDisplaySize(61, 96).setDepth(20)

    this.playerSensor = this.add.zone(world.player.x, world.player.y - 18, 28, 34)
    this.physics.add.existing(this.playerSensor)
    for (const germ of world.germs) {
      const sprite = this.add.image(germ.x, germ.y, 'germ').setDisplaySize(62, 66).setDepth(15)
      this.tweens.add({ targets: sprite, scaleX: sprite.scaleX * 1.08, scaleY: sprite.scaleY * .94, duration: 450 + germ.phase * 60, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
      this.germSprites.push(sprite)
      const sensor = this.add.zone(germ.x, germ.y, 38, 38)
      this.physics.add.existing(sensor)
      this.germSensors.push(sensor)
      this.physics.add.overlap(this.playerSensor, sensor, () => this.onGermBump(germ))
    }
    const itemArt: Record<string, string> = { soap: 'soap', towel: 'towel', brush: 'brush', wash: 'wash', sanitizer: 'sanitizer' }
    for (const item of world.items) {
      const sprite = this.add.image(item.x, item.y, itemArt[item.id]).setDisplaySize(54, 56).setDepth(11)
      this.tweens.add({ targets: sprite, y: item.y - 11, scaleX: sprite.scaleX * 1.12, scaleY: sprite.scaleY * 1.12, alpha: .82, duration: 720 + item.phase * 70, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
      this.itemSprites.set(item.id, sprite)
      const sensor = this.add.zone(item.x, item.y, 60, 60)
      this.physics.add.existing(sensor)
      this.itemSensors.set(item.id, sensor)
      this.physics.add.overlap(this.playerSensor, sensor, () => this.onCollect(item.id))
    }

    this.cameras.main.setBounds(0, 0, GAME_WIDTH, GAME_HEIGHT)
    this.cameras.main.startFollow(this.player, true, .08, .08)
    this.cameras.main.setDeadzone(260, 160)
    this.onReady(this)
  }

  setPaused(paused: boolean) {
    this.pausedRef.current = paused
    if (paused) this.physics.world.pause()
    else this.physics.world.resume()
  }

  startMission() {
    const world = this.worldRef.current
    if (world.started) return
    world.started = true
    world.message = QUEST_SCRIPT.start
    world.messageTime = 4
    this.onSnapshot(world)
  }

  resetMissionVisuals() {
    for (const item of this.worldRef.current.items) {
      const sprite = this.itemSprites.get(item.id)
      if (!sprite) continue
      this.tweens.killTweensOf(sprite)
      sprite.setDisplaySize(54, 56).setPosition(item.x, item.y).setVisible(true).setAlpha(1).setAngle(0)
      this.tweens.add({ targets: sprite, y: item.y - 11, scaleX: sprite.scaleX * 1.12, scaleY: sprite.scaleY * 1.12, alpha: .82, duration: 720 + item.phase * 70, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    }
  }

  direction(direction: Direction) {
    const world = this.worldRef.current
    if (this.pausedRef.current || !this.worldRef.current.started) return
    if (world.stage === 'wash') pressDirection(world, direction)
    else world.keys.add(direction)
  }

  interact() { interactWithSink(this.worldRef.current) }

  update(_time: number, deltaMs: number) {
    if (this.pausedRef.current) return
    const world = this.worldRef.current
    updateWorld(world, deltaMs / 1000)
    const player = world.player
    const moving = world.keys.size > 0 && world.stage === 'collect'
    const stride = Math.sin(player.walkTime * 1.7)
    this.player.setPosition(player.x, player.y - (moving ? Math.abs(stride) * 4 : Math.sin(player.walkTime) * 2))
    this.player.setDepth(player.y)
    this.player.setFlipX(player.direction === 'left')
    this.player.setAlpha(1)
    if (player.damageFlash > 0) this.player.setTint(0xffc2c8)
    else this.player.clearTint()
    if (moving) {
      const key = player.direction === 'up' ? 'girlBack' : player.direction === 'down' ? 'girl' : 'girlRun'
      if (this.player.texture.key !== key) this.player.setTexture(key)
      const width = key === 'girlRun' ? (world.running ? 64 : 58) : 66
      const height = key === 'girlRun' ? (world.running ? 100 : 91) : 77
      const gait = Math.abs(stride)
      this.player.setDisplaySize(width * (1 - gait * .035), height * (1 + gait * .025))
      this.player.rotation = player.direction === 'up' ? -.025 : player.direction === 'down' ? .025 : stride * .075
    } else {
      const idleTexture = player.direction === 'up' ? 'girlBack' : player.direction === 'down' ? 'girl' : 'girlRun'
      if (this.player.texture.key !== idleTexture) this.player.setTexture(idleTexture)
      this.player.setDisplaySize(idleTexture === 'girlRun' ? 58 : 66, idleTexture === 'girlRun' ? 91 : 77)
      this.player.rotation = Math.sin(player.walkTime * .7) * .012
    }
    if (world.stage === 'complete') {
      const cheer = 1 + Math.sin(world.victoryTime * 12) * .07
      this.player.setDisplaySize(58 * cheer, 91 * cheer)
    }

    world.germs.forEach((germ, index) => {
      const sprite = this.germSprites[index]
      const sensor = this.germSensors[index]
      sprite.setPosition(germ.x, germ.y + Math.sin(germ.phase) * 9).setRotation(Math.sin(germ.phase * .7) * .2).setDepth(germ.y)
      sensor.setPosition(germ.x, germ.y)
    })
    for (const item of world.items) {
      const sprite = this.itemSprites.get(item.id)!
      const sensor = this.itemSensors.get(item.id)!
      sprite.setVisible(!item.collected)
      const body = sensor.body as Phaser.Physics.Arcade.Body
      body.enable = !item.collected
      if (!item.collected) { sensor.setPosition(item.x, item.y); sprite.setDepth(item.y) }
    }
    this.playerSensor.setPosition(player.x, player.y - 17)
    this.syncParticles(world)
    if (_time - this.lastSnapshot > 100) { this.onSnapshot(world); this.lastSnapshot = _time }
  }

  private onCollect(id: string) {
    const world = this.worldRef.current
    const item = world.items.find(candidate => candidate.id === id)
    if (!item || item.collected || !world.started || world.stage !== 'collect') return
    item.collected = true
    world.score += 100
    world.player.collectFlash = .5
    const remaining = world.items.filter(candidate => !candidate.collected).length
    const found = world.items.length - remaining
    world.message = remaining === 0 ? QUEST_SCRIPT.kitReady : found === 1 ? QUEST_SCRIPT.firstSupply : `${item.label} found! ${remaining} more to go.`
    world.messageTime = 2.4
    emitParticles(world, item.x, item.y, ['#ffe185', '#8fd8c0', '#ff9baa'], 22)
    const sprite = this.itemSprites.get(id)
    if (sprite) this.tweens.add({ targets: sprite, scaleX: sprite.scaleX * 1.7, scaleY: sprite.scaleY * 1.7, alpha: 0, angle: 40, duration: 240, onComplete: () => sprite.setVisible(false) })
  }

  private onGermBump(germ: QuestWorld['germs'][number]) {
    const world = this.worldRef.current
    if (!world.started || world.stage !== 'collect' || world.player.invulnerable > 0) return
    world.health -= 1
    world.score = Math.max(0, world.score - 25)
    world.player.invulnerable = 1.65
    world.player.damageFlash = .45
    world.message = world.health > 0 ? QUEST_SCRIPT.germHit : QUEST_SCRIPT.checkpoint
    world.messageTime = 3
    emitParticles(world, world.player.x, world.player.y, ['#bd86ec', '#fff0d1', '#ff9baa'], 20)
    germ.x = germ.patrolX
    germ.y = germ.patrolY
    if (world.health <= 0) { world.health = 3; world.player.x = PLAYER_START.x; world.player.y = PLAYER_START.y }
    this.onSnapshot(world)
  }

  private syncParticles(world: QuestWorld) {
    const active = new Set(world.particles)
    for (const particle of world.particles) {
      let view = this.particleViews.get(particle)
      if (!view) { view = this.add.circle(particle.x, particle.y, particle.size, Phaser.Display.Color.HexStringToColor(particle.color).color).setDepth(40); this.particleViews.set(particle, view) }
      view.setPosition(particle.x, particle.y).setAlpha(Math.max(0, Math.min(1, particle.life * 1.8))).setScale(Math.max(.15, particle.life * 2))
    }
    for (const [particle, view] of this.particleViews) if (!active.has(particle)) { view.destroy(); this.particleViews.delete(particle) }
  }
}

export function createQuestPhaserGame(parent: HTMLElement, worldRef: MutableRefObject<QuestWorld>, pausedRef: MutableRefObject<boolean>, onSnapshot: (world: QuestWorld) => void, onReady: (scene: PhaserQuestScene) => void) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#b8e4d9',
    transparent: false,
    scale: { mode: Phaser.Scale.ENVELOP, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { debug: false, gravity: { x: 0, y: 0 } } },
    render: { antialias: true, roundPixels: false },
    scene: [new PhaserQuestScene(worldRef, pausedRef, onSnapshot, onReady)],
  })
}
