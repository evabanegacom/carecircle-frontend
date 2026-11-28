import Phaser from 'phaser'
import type { MutableRefObject } from 'react'
import { emitParticles } from './effects'
import { interactWithGoal, pressDirection } from './mission'
import { GAME_HEIGHT, GAME_WIDTH, getMission, PLAYER_START } from './scene'
import { updateWorld } from './world'
import type { Direction, Particle, QuestWorld } from './types'

const FILES = {
  bathroom: 'bathroom.svg', sink: 'sink.svg', garden: 'sunny-garden.svg', picnicTable: 'picnic-table.svg', germ: 'germ.svg', crumb: 'crumb-gremlin.svg',
  kemiWalk0: 'kemi-walk-0.svg', kemiWalk1: 'kemi-walk-1.svg', kemiWalk2: 'kemi-walk-2.svg', kemiWalk3: 'kemi-walk-3.svg',
  soap: 'soap-bar.png', towel: 'folded-towel.png', brush: 'soap-bar-pink.png',
  wash: 'handwash-bottle.png', sanitizer: 'hygiene-bottle.png',
  apple: 'fruit-apple.svg', berry: 'fruit-berries.svg', banana: 'fruit-banana.svg', carrot: 'fruit-carrot.svg', orange: 'fruit-orange.svg',
  familyBedroom: 'family-bedroom.svg', patientBed: 'patient-bed.svg', patientRecovered: 'patient-recovered.svg',
  'care-bottle': 'care-bottle.svg', 'care-blister': 'care-blister.svg', 'care-liquid': 'care-liquid.svg', 'care-patch': 'care-patch.svg', 'care-inhaler': 'care-inhaler.svg',
} as const
const asset = (file: string) => `/game-assets/${file}`

/** Phaser owns the animation loop, render list, tweens, cameras, and Arcade overlap events. */
export class PhaserQuestScene extends Phaser.Scene {
  private worldRef: MutableRefObject<QuestWorld>
  private pausedRef: MutableRefObject<boolean>
  private onSnapshot: (world: QuestWorld) => void
  private onReady: (scene: PhaserQuestScene) => void
  private player!: Phaser.GameObjects.Sprite
  private goalObject!: Phaser.GameObjects.Image
  private goalRing!: Phaser.GameObjects.Ellipse
  private goalTrail!: Phaser.GameObjects.Graphics
  private goalArrow!: Phaser.GameObjects.Text
  private goalStatus!: Phaser.GameObjects.Text
  private playerSensor!: Phaser.GameObjects.Zone
  private germSprites: Phaser.GameObjects.Image[] = []
  private germSensors: Phaser.GameObjects.Zone[] = []
  private itemSprites = new Map<string, Phaser.GameObjects.Image>()
  private itemHalos = new Map<string, Phaser.GameObjects.Ellipse>()
  private itemSensors = new Map<string, Phaser.GameObjects.Zone>()
  private particleViews = new Map<Particle, Phaser.GameObjects.Arc>()
  private lastSnapshot = 0
  private audioContext: AudioContext | null = null
  private musicInterval: number | null = null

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
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.musicInterval !== null) window.clearInterval(this.musicInterval)
      this.musicInterval = null
      if (this.audioContext) void this.audioContext.close()
      this.audioContext = null
    })
    const world = this.worldRef.current
    const mission = getMission(world.missionId)
    const backgroundKey = world.missionId === 'clean-hands' ? 'bathroom' : world.missionId === 'rainbow-snack' ? 'garden' : 'familyBedroom'
    const goalKey = world.missionId === 'clean-hands' ? 'sink' : world.missionId === 'rainbow-snack' ? 'picnicTable' : 'patientBed'
    const hazardKey = world.missionId === 'rainbow-snack' ? 'crumb' : 'germ'
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, backgroundKey).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(0)
    this.goalTrail = this.add.graphics().setDepth(4).setVisible(false)

    // Soft drifting pollen adds a little life without cluttering the floor.
    for (let index = 0; index < 7; index++) {
      const x = 46 + ((index * 113) % 860)
      const pollen = this.add.circle(x, GAME_HEIGHT + 20 + index * 18, 2 + index % 2, 0xfff4a5, 0.76).setDepth(2)
      this.tweens.add({ targets: pollen, y: 195 - index * 17, x: x + (index % 2 ? 28 : -24), alpha: 0.2, duration: 5100 + index * 310, delay: index * 370, repeat: -1, yoyo: false, onRepeat: () => { pollen.y = GAME_HEIGHT + 18; pollen.x = x } })
    }
    this.goalRing = this.add.ellipse(mission.goal.x, mission.goal.y, 188, 76, 0xffed91, 0.24).setStrokeStyle(6, 0xffdf45, 0.98).setDepth(3).setVisible(false)
    this.tweens.add({ targets: this.goalRing, scale: 1.12, alpha: 0.56, duration: 760, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    this.goalArrow = this.add.text(mission.goal.x, mission.goal.y - 52, '⬇', { fontFamily: 'system-ui', fontSize: '50px', color: '#55d746', stroke: '#faffd7', strokeThickness: 7 }).setOrigin(.5).setDepth(30).setVisible(false)
    this.tweens.add({ targets: this.goalArrow, y: mission.goal.y - 43, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    this.goalStatus = this.add.text(mission.goal.x, mission.goal.y - 94, '', { fontFamily: 'system-ui', fontSize: '13px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#173e70', padding: { x: 10, y: 7 }, align: 'center' }).setOrigin(.5).setDepth(31).setVisible(false)

    this.goalObject = this.add.image(mission.goal.x, mission.goal.y + 10, goalKey).setDisplaySize(220, 138).setDepth(6)
    this.player = this.add.sprite(world.player.x, world.player.y, 'kemiWalk0').setOrigin(.5, 1).setDisplaySize(64, 76).setDepth(20)

    this.playerSensor = this.add.zone(world.player.x, world.player.y - 18, 28, 34)
    this.physics.add.existing(this.playerSensor)
    for (const germ of world.germs) {
      const sprite = this.add.image(germ.x, germ.y, hazardKey).setDisplaySize(48, 52).setDepth(15)
      this.tweens.add({ targets: sprite, scaleX: sprite.scaleX * 1.08, scaleY: sprite.scaleY * .94, duration: 450 + germ.phase * 60, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
      this.germSprites.push(sprite)
      const sensor = this.add.zone(germ.x, germ.y, 38, 38)
      this.physics.add.existing(sensor)
      this.germSensors.push(sensor)
      this.physics.add.overlap(this.playerSensor, sensor, () => this.onGermBump(germ))
    }
    const itemArt: Record<string, string> = Object.fromEntries(mission.items.map(item => [item.id, item.id]))
    const itemColors: Record<string, number> = { soap: 0xff67a8, towel: 0x28bde9, brush: 0xff8da9, wash: 0x35c4e7, sanitizer: 0x43c98f, apple: 0xf14653, berry: 0x665dd7, banana: 0xf2bd38, carrot: 0xf18435, orange: 0xff9d32 }
    for (const item of world.items) {
      const halo = this.add.ellipse(item.x, item.y, 46, 40, 0xfffbef, .96).setStrokeStyle(3, itemColors[item.id], 1).setDepth(item.y - 1)
      this.itemHalos.set(item.id, halo)
      const sprite = this.add.image(item.x, item.y, itemArt[item.id]).setDisplaySize(33, 35).setDepth(11)
      this.tweens.add({ targets: sprite, y: item.y - 7, scaleX: sprite.scaleX * 1.09, scaleY: sprite.scaleY * 1.09, duration: 880 + item.phase * 70, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
      this.itemSprites.set(item.id, sprite)
      const sensor = this.add.zone(item.x, item.y, 42, 42)
      this.physics.add.existing(sensor)
      this.itemSensors.set(item.id, sensor)
      this.physics.add.overlap(this.playerSensor, sensor, () => this.onCollect(item.id))
    }

    this.cameras.main.setBounds(0, 0, GAME_WIDTH, GAME_HEIGHT)
    this.cameras.main.startFollow(this.player, true, .08, .08)
    this.cameras.main.setDeadzone(260, 130)
    this.onReady(this)
  }

  setPaused(paused: boolean) {
    this.pausedRef.current = paused
    if (paused) this.physics.world.pause()
    else this.physics.world.resume()
    if (paused) void this.audioContext?.suspend()
    else void this.audioContext?.resume()
  }

  startMission() {
    const world = this.worldRef.current
    if (world.started) return
    this.enableAudio()
    this.startBackgroundMusic()
    world.started = true
    world.message = getMission(world.missionId).start
    world.messageTime = 4
    this.onSnapshot(world)
  }

  resetMissionVisuals() {
    const world = this.worldRef.current
    if (world.missionId === 'relative-care') this.goalObject.setTexture('patientBed')
    world.germs.forEach((germ, index) => {
      const sprite = this.germSprites[index]
      const sensor = this.germSensors[index]
      sprite?.setVisible(true).setPosition(germ.x, germ.y)
      const body = sensor?.body as Phaser.Physics.Arcade.Body | undefined
      if (body) body.enable = true
      sensor?.setPosition(germ.x, germ.y)
    })
    for (const item of this.worldRef.current.items) {
      const sprite = this.itemSprites.get(item.id)
      if (!sprite) continue
      this.tweens.killTweensOf(sprite)
      sprite.setDisplaySize(33, 35).setPosition(item.x, item.y).setVisible(true).setAlpha(1).setAngle(0)
      this.itemHalos.get(item.id)?.setVisible(true)
      this.tweens.add({ targets: sprite, y: item.y - 7, scaleX: sprite.scaleX * 1.09, scaleY: sprite.scaleY * 1.09, duration: 880 + item.phase * 70, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    }
  }

  direction(direction: Direction) {
    const world = this.worldRef.current
    if (this.pausedRef.current || !this.worldRef.current.started) return
    const previousStage = world.stage
    if (world.stage === 'wash') {
      const previousStep = world.washStep
      pressDirection(world, direction)
      if (world.washStep > previousStep) this.playGoalFeedback()
    } else if (world.stage === 'treat') {
      const mission = getMission(world.missionId)
      const closeToPatient = Math.hypot(world.player.x - mission.goal.x, world.player.y - mission.goal.y) <= (mission.interactionRadius ?? 82)
      const nextStep = mission.lesson[world.washStep]
      if (closeToPatient && nextStep?.direction === direction) {
        const previousStep = world.washStep
        pressDirection(world, direction)
        if (world.washStep > previousStep) this.playGoalFeedback()
      } else world.keys.add(direction)
    } else world.keys.add(direction)
    if (previousStage !== 'complete' && world.stage === 'complete') this.playCompletionSound()
  }

  interact() {
    const world = this.worldRef.current
    const previousStage = world.stage
    interactWithGoal(world)
    if (previousStage !== world.stage) this.playGoalFeedback()
    this.onSnapshot(world)
  }

  private playGoalFeedback() {
    this.tweens.add({ targets: this.goalObject, scaleX: this.goalObject.scaleX * 1.08, scaleY: this.goalObject.scaleY * 1.08, duration: 120, yoyo: true, ease: 'Back.Out' })
    this.cameras.main.shake(110, 0.0015)
    const goal = getMission(this.worldRef.current.missionId).goal
    emitParticles(this.worldRef.current, goal.x, goal.y - 12, ['#ffe16a', '#ff91a5', '#77db8b', '#73d9f1'], 10)
  }

  private enableAudio() {
    if (!this.audioContext) {
      const AudioContextConstructor = window.AudioContext
      if (!AudioContextConstructor) return
      this.audioContext = new AudioContextConstructor()
    }
    void this.audioContext.resume()
  }

  private startBackgroundMusic() {
    if (this.musicInterval !== null) return
    const melody = [523, 659, 784, 659, 587, 698, 880, 698]
    let step = 0
    const playMusicNote = () => {
      this.playTone(melody[step % melody.length], .24, 'triangle', .01)
      if (step % 4 === 0) this.playTone([262, 330, 392, 330][Math.floor(step / 4) % 4], .34, 'sine', .007)
      step++
    }
    playMusicNote()
    this.musicInterval = window.setInterval(playMusicNote, 380)
  }

  private playTone(frequency: number, duration: number, type: OscillatorType = 'sine', volume = .05, delay = 0) {
    const context = this.audioContext
    if (!context || context.state !== 'running') return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const start = context.currentTime + delay
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, start)
    gain.gain.setValueAtTime(volume, start)
    gain.gain.exponentialRampToValueAtTime(.001, start + duration)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(start)
    oscillator.stop(start + duration)
  }

  private playCollectSound() {
    this.playTone(740, .12, 'sine', .055)
    this.playTone(990, .18, 'triangle', .045, .09)
  }

  private playCompletionSound() {
    this.playTone(523, .3, 'triangle', .055)
    this.playTone(659, .3, 'triangle', .05, .12)
    this.playTone(784, .34, 'triangle', .05, .24)
    this.playTone(1047, .55, 'sine', .045, .38)
  }

  private playHitSound() {
    this.playTone(190, .2, 'sawtooth', .07)
    this.playTone(115, .28, 'triangle', .055, .04)
  }

  update(_time: number, deltaMs: number) {
    if (this.pausedRef.current) return
    const world = this.worldRef.current
    updateWorld(world, deltaMs / 1000)
    const mission = getMission(world.missionId)
    const allItemsFound = world.items.every(item => item.collected)
    const showRoute = allItemsFound && world.stage === 'collect'
    this.goalArrow.setVisible(showRoute)
    this.goalRing.setVisible(allItemsFound && world.stage !== 'complete')
    this.goalStatus.setVisible(allItemsFound)
    this.goalTrail.clear().setVisible(showRoute)
    if (showRoute) {
      const startX = world.player.x
      const startY = world.player.y - 24
      const endX = mission.goal.x
      const endY = mission.goal.y - 30
      const distance = Math.hypot(endX - startX, endY - startY)
      const dotCount = Math.floor(distance / 30)
      for (let index = 1; index < dotCount; index++) {
        const progress = index / dotCount
        const x = startX + (endX - startX) * progress
        const y = startY + (endY - startY) * progress
        this.goalTrail.lineStyle(2, 0x173d70, 0.76).strokeCircle(x, y, 7)
        this.goalTrail.fillStyle(0xffdc4d, 1).fillCircle(x, y, 4)
      }
    }
    if (allItemsFound) {
      this.goalStatus.setText(world.stage === 'collect' ? `PRESS E  ·  ${world.missionId === 'clean-hands' ? 'WASH HANDS' : world.missionId === 'rainbow-snack' ? 'BUILD SNACK' : 'HELP NIA'}` : world.stage === 'wash' || world.stage === 'treat' ? `${world.washStep + 1} / ${mission.lesson.length}  ·  ${mission.lesson[world.washStep]?.name.toUpperCase() || 'FINISH'}` : world.stage === 'failed' ? 'TIME IS UP' : 'MISSION COMPLETE!')
    }
    const player = world.player
    const moving = world.keys.size > 0 && (world.stage === 'collect' || world.stage === 'treat')
    const stride = Math.sin(player.walkTime * 1.7)
    this.player.setPosition(player.x, player.y - (moving ? Math.abs(stride) * 3 : Math.sin(player.walkTime) * 1))
    this.player.setDepth(player.y)
    this.player.setFlipX(player.direction === 'left')
    this.player.setAlpha(1)
    if (moving) {
      const frameRate = world.running ? 12 : 8
      const timeUnitsPerSecond = world.running ? 15 : 10
      const frameIndex = Math.floor(player.walkTime * frameRate / timeUnitsPerSecond) % 4
      const frameKey = `kemiWalk${frameIndex}`
      if (this.player.texture.key !== frameKey) this.player.setTexture(frameKey)
      this.player.rotation = stride * .025
    } else {
      if (this.player.texture.key !== 'kemiWalk0') this.player.setTexture('kemiWalk0')
      this.player.rotation = Math.sin(player.walkTime * .7) * .008
    }
    if (world.stage === 'complete') {
      const cheer = 1 + Math.sin(world.victoryTime * 12) * .07
      this.player.setDisplaySize(64 * cheer, 76 * cheer)
    }

    world.germs.forEach((germ, index) => {
      const sprite = this.germSprites[index]
      const sensor = this.germSensors[index]
      const recovered = world.missionId === 'relative-care' && world.stage === 'complete'
      sprite.setVisible(!recovered)
      const body = sensor.body as Phaser.Physics.Arcade.Body
      body.enable = !recovered
      sprite.setPosition(germ.x, germ.y + Math.sin(germ.phase) * 9).setRotation(Math.sin(germ.phase * .7) * .2).setDepth(germ.y)
      sensor.setPosition(germ.x, germ.y)
    })
    if (world.missionId === 'relative-care' && world.stage === 'complete' && this.goalObject.texture.key !== 'patientRecovered') {
      this.goalObject.setTexture('patientRecovered')
    }
    for (const item of world.items) {
      const sprite = this.itemSprites.get(item.id)!
      const halo = this.itemHalos.get(item.id)!
      const sensor = this.itemSensors.get(item.id)!
      sprite.setVisible(!item.collected)
      halo.setVisible(!item.collected)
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
    this.playCollectSound()
    world.score += 100
    world.player.collectFlash = .5
    const remaining = world.items.filter(candidate => !candidate.collected).length
    const found = world.items.length - remaining
    const mission = getMission(world.missionId)
    world.message = remaining === 0 ? mission.ready : found === 1 ? mission.firstFind : `${item.label} found! ${remaining} more to go.`
    world.messageTime = 2.4
    emitParticles(world, item.x, item.y, ['#ffe185', '#8fd8c0', '#ff9baa'], 22)
    const sprite = this.itemSprites.get(id)
    if (sprite) this.tweens.add({ targets: sprite, scaleX: sprite.scaleX * 1.7, scaleY: sprite.scaleY * 1.7, alpha: 0, angle: 40, duration: 240, onComplete: () => sprite.setVisible(false) })
    this.itemHalos.get(id)?.setVisible(false)
  }

  private onGermBump(germ: QuestWorld['germs'][number]) {
    const world = this.worldRef.current
    const canBeHit = world.stage === 'collect' || (world.stage === 'treat' && world.missionId === 'relative-care')
    if (!world.started || !canBeHit || world.player.invulnerable > 0) return
    world.health -= 1
    this.playHitSound()
    world.score = Math.max(0, world.score - 25)
    world.player.invulnerable = 1.65
    world.player.damageFlash = .45
    world.message = world.health > 0 ? 'That little germ caught you! Keep moving and watch your hearts.' : 'Take a breath, then get back into the room. Your collected items are safe.'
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
    // Fit the complete world inside mobile viewports so neither side is cropped.
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { debug: false, gravity: { x: 0, y: 0 } } },
    render: { antialias: true, roundPixels: true },
    scene: [new PhaserQuestScene(worldRef, pausedRef, onSnapshot, onReady)],
  })
}
