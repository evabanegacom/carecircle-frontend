import { useEffect, useRef, useState, type MutableRefObject, type PointerEvent as ReactPointerEvent } from 'react'
import Phaser from 'phaser'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BadgeCheck, Check, Crosshair, Heart, HeartPulse, Pause, Play, RotateCcw, Sparkles, Timer, PackageCheck } from 'lucide-react'
import './hospitalRunMission.css'

const WIDTH = 960
const HEIGHT = 540
const LEVEL_LENGTH = 3900
const FINISH_X = 3610
const TIME_LIMIT = 90
const START_X = 130
const START_Y = 400
const ROUTE_HALF_HEIGHT = 98
const PLAYFIELD_TOP = 155

type Controls = { up: boolean; down: boolean; left: boolean; right: boolean; run: boolean }
type Pack = { id: string; label: string; x: number; y: number; art: string; state: 'available' | 'carried' | 'secured' | 'lost'; carrier: string | null; sprite?: Phaser.GameObjects.Container }
type Rival = { id: string; name: string; x: number; y: number; speed: number; tint: number; packId: string | null; stunnedFor: number; view?: Phaser.GameObjects.Container }
type Virus = { id: string; x: number; y: number; speed: number; stunnedFor: number; view?: Phaser.GameObjects.Container }
type RunState = { started: boolean; stage: 'collect' | 'deliver' | 'complete' | 'failed'; seconds: number; lives: number; ammo: number; weaponFound: boolean; secured: string[]; packs: Pack[]; rivals: Rival[]; viruses: Virus[]; playerX: number; playerY: number; zone: string; message: string }

const packInfo = [
  { id: 'care-a', label: 'Care pack A', x: 590, y: 400, tint: 0x66d5ee, art: 'care-bottle' },
  { id: 'care-b', label: 'Care pack B', x: 1190, y: 305, tint: 0xffc767, art: 'care-blister' },
  { id: 'care-c', label: 'Care pack C', x: 2050, y: 430, tint: 0x9add8c, art: 'care-liquid' },
  { id: 'care-d', label: 'Care pack D', x: 2600, y: 430, tint: 0xd0a4ff, art: 'care-patch' },
  { id: 'care-e', label: 'Care pack E', x: 3380, y: 320, tint: 0xff9dad, art: 'care-inhaler' },
]

function routeCenter(x: number) {
  const bends = [
    { start: 0, end: 760, from: 400, to: 400 },
    { start: 760, end: 970, from: 400, to: 305 },
    { start: 970, end: 1640, from: 305, to: 305 },
    { start: 1640, end: 1900, from: 305, to: 430 },
    { start: 1900, end: 2720, from: 430, to: 430 },
    { start: 2720, end: 2990, from: 430, to: 320 },
    { start: 2990, end: LEVEL_LENGTH, from: 320, to: 320 },
  ]
  const segment = bends.find(item => x <= item.end) ?? bends[bends.length - 1]
  const t = Phaser.Math.Clamp((x - segment.start) / (segment.end - segment.start), 0, 1)
  return Phaser.Math.Linear(segment.from, segment.to, t)
}

function makeRunState(): RunState {
  return {
    started: false, stage: 'collect', seconds: TIME_LIMIT, lives: 4, ammo: 0, weaponFound: false, secured: [],
    packs: packInfo.map(pack => ({ ...pack, state: 'available', carrier: null })),
    rivals: [
      { id: 'aya', name: 'AYA', x: START_X, y: 325, speed: 166, tint: 0x42a798, packId: null, stunnedFor: 0 },
      { id: 'noah', name: 'NOAH', x: START_X, y: 468, speed: 170, tint: 0xed9b42, packId: null, stunnedFor: 0 },
    ],
    viruses: [
      { id: 'germ-a', x: 1020, y: 305, speed: 72, stunnedFor: 0 },
      { id: 'germ-b', x: 2180, y: 430, speed: 80, stunnedFor: 0 },
      { id: 'germ-c', x: 3150, y: 320, speed: 88, stunnedFor: 0 },
    ],
    playerX: START_X, playerY: START_Y, zone: 'ADMISSIONS', message: 'Collect the care packs, beat Aya and Noah, and dodge the three chasing viruses.',
  }
}

class HospitalRunScene extends Phaser.Scene {
  private stateRef: MutableRefObject<RunState>
  private controlsRef: MutableRefObject<Controls>
  private heldKeysRef: MutableRefObject<Set<string>>
  private onUpdate: (state: RunState) => void
  private onReady: (scene: HospitalRunScene) => void
  private player!: Phaser.GameObjects.Sprite
  private foamPickup!: Phaser.GameObjects.Container
  private lastSnapshot = 0
  private elapsedSeconds = 0
  private interactionWasDown = false
  private fireWasDown = false
  private virusInvulnerability = 0
  private facingX = 1
  private audioContext: AudioContext | null = null
  private musicInterval: number | null = null

  constructor(stateRef: MutableRefObject<RunState>, controlsRef: MutableRefObject<Controls>, heldKeysRef: MutableRefObject<Set<string>>, onUpdate: (state: RunState) => void, onReady: (scene: HospitalRunScene) => void) {
    super({ key: 'PeerCareHospitalRun' })
    this.stateRef = stateRef
    this.controlsRef = controlsRef
    this.heldKeysRef = heldKeysRef
    this.onUpdate = onUpdate
    this.onReady = onReady
  }

  preload() {
    for (let frame = 0; frame < 4; frame++) this.load.svg(`kemi-${frame}`, `/game-assets/kemi-walk-${frame}.svg`, { scale: 2 })
    for (const pack of packInfo) this.load.svg(pack.art, `/game-assets/${pack.art}.svg`, { scale: 2 })
    this.load.svg('nia-bed', '/game-assets/patient-bed.svg', { scale: 2 })
    this.load.svg('germ', '/game-assets/germ.svg', { scale: 2 })
  }

  create() {
    this.elapsedSeconds = 0
    this.interactionWasDown = false
    this.fireWasDown = false
    this.virusInvulnerability = 0
    this.facingX = 1
    this.lastSnapshot = 0
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.musicInterval !== null) window.clearInterval(this.musicInterval)
      this.musicInterval = null
      if (this.audioContext) void this.audioContext.close()
      this.audioContext = null
    })
    this.stateRef.current = makeRunState()
    const state = this.stateRef.current
    this.drawHospital()
    this.add.image(FINISH_X + 150, 340, 'nia-bed').setDisplaySize(238, 159).setDepth(5)
    this.add.text(FINISH_X + 65, 244, "NIA'S RECOVERY ROOM", { fontFamily: 'system-ui', fontSize: '20px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#246e81', padding: { x: 15, y: 9 } }).setDepth(2)
    this.add.rectangle(FINISH_X + 140, 320, 250, 7, 0x4c8d91).setDepth(1)
    this.add.text(FINISH_X + 25, 410, "Bring all five sealed care packs to Nia's nurse", { fontFamily: 'system-ui', fontSize: '13px', color: '#f7ffff', backgroundColor: '#214e70', padding: { x: 10, y: 7 } }).setDepth(2)

    state.packs.forEach((pack, index) => {
      const view = this.add.container(pack.x, pack.y).setDepth(pack.y + 10)
      view.add(this.add.ellipse(0, 10, 72, 25, packInfo[index].tint, .26).setStrokeStyle(3, packInfo[index].tint, .9))
      view.add(this.add.ellipse(0, 18, 50, 13, 0x183950, 0.24))
      view.add(this.add.image(0, -9, pack.art).setDisplaySize(42, 46))
      view.add(this.add.text(0, 32, String.fromCharCode(65 + index), { fontFamily: 'system-ui', fontSize: '12px', fontStyle: 'bold', color: '#17344b', backgroundColor: '#ffffff', padding: { x: 5, y: 2 } }).setOrigin(.5))
      this.tweens.add({ targets: view, y: pack.y - 6, duration: 700 + index * 75, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
      pack.sprite = view
    })

    const foamX = 1470
    const foamY = routeCenter(foamX)
    this.foamPickup = this.add.container(foamX, foamY).setDepth(foamY + 15)
    this.foamPickup.add(this.add.ellipse(0, 13, 58, 18, 0x2d7891, .2))
    this.foamPickup.add(this.add.circle(0, 0, 27, 0x86d8df, .23).setStrokeStyle(2, 0x4295a4, .8))
    this.foamPickup.add(this.add.rectangle(0, 0, 34, 20, 0x43b9bd).setStrokeStyle(3, 0xf4ffff))
    this.foamPickup.add(this.add.rectangle(18, -2, 13, 8, 0x33758b).setStrokeStyle(2, 0xf4ffff))
    this.foamPickup.add(this.add.text(0, 31, 'FOAM SPRAYER', { fontFamily: 'system-ui', fontSize: '9px', fontStyle: 'bold', color: '#245b69', backgroundColor: '#efffff', padding: { x: 6, y: 3 } }).setOrigin(.5))
    this.tweens.add({ targets: this.foamPickup, y: foamY - 5, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.inOut' })

    state.rivals.forEach(rival => { rival.view = this.makeRival(rival) })
    state.viruses.forEach(virus => { virus.view = this.makeVirus(virus) })
    this.player = this.add.sprite(state.playerX, START_Y, 'kemi-0').setOrigin(.5, 1).setDisplaySize(68, 82).setDepth(410)
    this.cameras.main.setBounds(0, 0, LEVEL_LENGTH, HEIGHT)
    this.cameras.main.startFollow(this.player, true, .12, .12)
    this.cameras.main.setDeadzone(330, 170)
    this.physics.world.setBounds(0, 120, LEVEL_LENGTH, 400)
    this.onUpdate(state)
    this.onReady(this)
  }

  private drawHospital() {
    this.add.rectangle(LEVEL_LENGTH / 2, HEIGHT / 2, LEVEL_LENGTH, HEIGHT, 0xfff0ce).setDepth(-10)
    this.add.rectangle(LEVEL_LENGTH / 2, 95, LEVEL_LENGTH, 190, 0xfff6df).setDepth(-9)
    const zones = [
      { start: 0, end: 900, name: 'ADMISSIONS', wall: 0xffd9a8, floor: 0xffc98a, stripe: 0xf28b54 },
      { start: 900, end: 1900, name: 'THE LONG CORRIDOR', wall: 0xe8c9ff, floor: 0xd9b8f0, stripe: 0x9a68d3 },
      { start: 1900, end: 2850, name: 'SUPPLY PHARMACY', wall: 0xc8f0b0, floor: 0xaee28f, stripe: 0x58ad68 },
      { start: 2850, end: LEVEL_LENGTH, name: 'RECOVERY WARD', wall: 0xffd0d8, floor: 0xffb7c5, stripe: 0xe96d88 },
    ]
    zones.forEach((zone, index) => {
      const center = (zone.start + zone.end) / 2
      const width = zone.end - zone.start
      this.add.rectangle(center, 95, width, 190, zone.wall).setDepth(-8)
      this.add.rectangle(center, 364, width, 352, zone.floor).setDepth(-7)
      this.add.rectangle(center, 190, width, 9, zone.stripe).setDepth(-6)
      this.add.rectangle(center, 535, width, 10, zone.stripe).setDepth(-6)
      this.add.text(center, 66, zone.name, { fontFamily: 'system-ui', fontSize: '17px', fontStyle: 'bold', color: '#31556c', backgroundColor: '#ffffffcc', padding: { x: 12, y: 7 } }).setOrigin(.5).setDepth(-2)
      for (let x = zone.start + 60; x < zone.end - 20; x += 80) this.add.rectangle(x, 365, 2, 335, index % 2 ? 0xb7c8d5 : 0xb4d0cd, .35).setDepth(-5)
      for (const y of [235, 315, 395, 475]) this.add.rectangle(center, y, width, 2, index % 2 ? 0xb7c8d5 : 0xb4d0cd, .29).setDepth(-5)
      for (let x = zone.start + 150; x < zone.end - 80; x += 280) {
        this.add.rectangle(x, 127, 100, 58, 0xf8ffff).setStrokeStyle(5, zone.stripe).setDepth(-4)
        this.add.rectangle(x, 127, 5, 58, zone.stripe).setDepth(-3)
        this.add.rectangle(x, 127, 100, 4, zone.stripe).setDepth(-3)
      }
    })
    this.drawWindingRoute()
    for (const [x, label] of [[980, 'CONSULT'], [1960, 'PHARMACY'], [2900, 'RECOVERY']] as const) {
      const center = routeCenter(x)
      this.add.rectangle(x - 82, center - 102, 9, 26, 0x7696a0).setDepth(1)
      this.add.rectangle(x + 82, center - 102, 9, 26, 0x7696a0).setDepth(1)
      this.add.text(x, center - 104, label, { fontFamily: 'system-ui', fontSize: '9px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#507a88', padding: { x: 6, y: 4 } }).setOrigin(.5).setDepth(3)
    }
    this.drawRoomLandmarks()
    this.add.rectangle(FINISH_X, 353, 10, 340, 0xffffff, .75).setDepth(-1)
    this.add.rectangle(START_X + 80, 365, 8, 320, 0xf1b75f, .86).setStrokeStyle(2, 0xfff5c9).setDepth(4)
    this.add.text(START_X + 78, 232, 'START', { fontFamily: 'system-ui', fontSize: '15px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#bd6a48', padding: { x: 12, y: 7 } }).setOrigin(.5).setDepth(5)
  }

  private drawWindingRoute() {
    const floor = this.add.graphics().setDepth(-4)
    const segments = [
      { x: 0, y: 400, w: 850, h: 220, color: 0xffffdf },
      { x: 900, y: 305, w: 850, h: 220, color: 0xf7eaff },
      { x: 1840, y: 430, w: 1010, h: 220, color: 0xe7ffd9 },
      { x: 2940, y: 320, w: 960, h: 220, color: 0xffe1e5 },
    ]
    for (const segment of segments) {
      floor.fillStyle(segment.color, 1)
      floor.fillRoundedRect(segment.x, segment.y - segment.h / 2, segment.w, segment.h, 28)
      floor.lineStyle(4, 0xffffff, .95)
      floor.strokeRoundedRect(segment.x, segment.y - segment.h / 2, segment.w, segment.h, 28)
      floor.lineStyle(2, 0x9cb8bb, .42)
      floor.strokeRoundedRect(segment.x + 8, segment.y - segment.h / 2 + 8, segment.w - 16, segment.h - 16, 22)
    }
    for (const bend of [
      { x: 830, y: 350, r: 145, color: 0xffffdf },
      { x: 1770, y: 368, r: 162, color: 0xf7eaff },
      { x: 2860, y: 375, r: 165, color: 0xe7ffd9 },
    ]) {
      floor.fillStyle(bend.color, 1)
      floor.fillCircle(bend.x, bend.y, bend.r)
      floor.lineStyle(4, 0xffffff, .95)
      floor.strokeCircle(bend.x, bend.y, bend.r)
      floor.lineStyle(2, 0x9cb8bb, .42)
      floor.strokeCircle(bend.x, bend.y, bend.r - 9)
    }
    // Room labels and door markers make the turns feel like a connected hospital, not a track.
    for (const [x, y, label, tint] of [
      [440, 224, 'TRIAGE OFFICE', '#397c88'],
      [1180, 205, 'CONSULT ROOM 02', '#6076a6'],
      [1540, 405, 'NURSE STATION', '#6076a6'],
      [2110, 290, 'SUPPLY PHARMACY', '#568b68'],
      [2570, 525, 'TREATMENT ROOM', '#568b68'],
      [3280, 205, 'RECOVERY WARD', '#bd8159'],
    ] as const) {
      this.add.text(x, y, label, { fontFamily: 'system-ui', fontSize: '11px', fontStyle: 'bold', color: '#ffffff', backgroundColor: tint, padding: { x: 9, y: 6 } }).setOrigin(.5).setDepth(4)
    }
    // Repeating tile markers bend with the route and make its direction easy to read.
    for (let x = 100; x < LEVEL_LENGTH - 80; x += 135) {
      const y = routeCenter(x)
      const dash = this.add.rectangle(x, y, 24, 3, 0x8caeb1, .45).setDepth(-3)
      dash.setAngle(x > 760 && x < 970 || x > 1640 && x < 1900 || x > 2720 && x < 2990 ? -25 : 0)
    }
  }

  private drawRoomLandmarks() {
    // Admissions check-in desk and planters set the scene at the shared start.
    this.add.rectangle(510, 278, 280, 80, 0x5d9ba4).setStrokeStyle(5, 0xf4ffff).setDepth(2)
    this.add.rectangle(510, 246, 300, 18, 0xe5fcf9).setStrokeStyle(4, 0x5d9ba4).setDepth(3)
    this.add.rectangle(550, 226, 38, 28, 0x31536a).setStrokeStyle(3, 0xf4ffff).setDepth(4)
    this.add.text(510, 200, 'ADMISSIONS  |  CHECK IN', { fontFamily: 'system-ui', fontSize: '13px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#397c88', padding: { x: 10, y: 6 } }).setOrigin(.5).setDepth(4)
    for (const x of [280, 790]) {
      this.add.rectangle(x, 301, 35, 28, 0xb88459).setDepth(2)
      this.add.ellipse(x, 250, 66, 104, 0x70a77c).setStrokeStyle(3, 0xe6fff0).setDepth(3)
      this.add.ellipse(x - 15, 255, 31, 63, 0x91c78d).setDepth(4)
      this.add.ellipse(x + 15, 250, 29, 57, 0x4f987e).setDepth(4)
    }

    // Waiting benches and windows distinguish the long corridor from admissions.
    for (const x of [1110, 1420, 1740]) {
      this.add.rectangle(x, 284, 128, 18, 0x587c91).setStrokeStyle(3, 0xffffff).setDepth(2)
      this.add.rectangle(x - 47, 312, 12, 38, 0x667e8d).setDepth(1)
      this.add.rectangle(x + 47, 312, 12, 38, 0x667e8d).setDepth(1)
      this.add.rectangle(x, 264, 12, 25, 0x91b8c5).setDepth(2)
    }
    for (const x of [1080, 1340, 1600, 1830]) {
      this.add.rectangle(x, 126, 150, 74, 0xc0e8f3).setStrokeStyle(7, 0xf9ffff).setDepth(-3)
      this.add.rectangle(x, 126, 5, 68, 0xffffff).setDepth(-2)
      this.add.rectangle(x, 126, 144, 4, 0xffffff).setDepth(-2)
    }
    this.add.text(1430, 216, 'LONG CORRIDOR  |  KEEP MOVING', { fontFamily: 'system-ui', fontSize: '13px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#6076a6', padding: { x: 10, y: 6 } }).setOrigin(.5).setDepth(4)
    // Small animated details make each stretch feel like a working hospital.
    for (const x of [1160, 1510, 1770]) {
      const clock = this.add.circle(x, 151, 20, 0xfffdf2).setStrokeStyle(3, 0x6f8fa5).setDepth(-1)
      this.add.line(x, 151, 0, 0, 0, -12, 0x547286, 3).setOrigin(0, 0).setDepth(0)
      const hand = this.add.rectangle(x + 5, 151, 12, 3, 0x547286).setOrigin(0, .5).setDepth(0)
      this.tweens.add({ targets: hand, angle: 360, duration: 5000, repeat: -1 })
      this.tweens.add({ targets: clock, alpha: { from: 1, to: .78 }, duration: 1200, yoyo: true, repeat: -1 })
    }
    // Bright floor arrows give the long route a sense of direction.
    for (let x = 420; x < FINISH_X - 100; x += 300) {
      const arrow = this.add.text(x, 510, '➜', { fontFamily: 'system-ui', fontSize: '24px', color: '#ffffff' }).setOrigin(.5).setAlpha(.55).setDepth(-3)
      this.tweens.add({ targets: arrow, x: x + 18, alpha: .9, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    }

    // Counters and medicine bays make the pharmacy a different visual space.
    this.add.rectangle(2370, 267, 390, 47, 0x78a888).setStrokeStyle(5, 0xf7fff4).setDepth(1)
    this.add.rectangle(2370, 239, 405, 17, 0xefffed).setStrokeStyle(4, 0x78a888).setDepth(2)
    this.add.text(2370, 205, 'SUPPLY PHARMACY', { fontFamily: 'system-ui', fontSize: '14px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#568b68', padding: { x: 12, y: 7 } }).setOrigin(.5).setDepth(4)
    for (const x of [2020, 2240, 2500, 2730]) {
      this.add.rectangle(x, 363, 78, 114, 0xf5fff5).setStrokeStyle(4, 0x5c9570).setDepth(1)
      for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) this.add.rectangle(x - 20 + col * 40, 329 + row * 32, 22, 18, [0x70c7d4, 0xf0bd55, 0x93a8e9, 0xf28ea2][(row + col + Math.floor(x / 200)) % 4]).setDepth(2)
    }

    // Recovery cubicles lead to Nia's room at the end of the run.
    for (const x of [2950, 3280, 3520]) {
      this.add.rectangle(x, 285, 5, 180, 0xc99575, .75).setDepth(1)
      this.add.rectangle(x + 65, 250, 125, 78, 0xe9f6fa).setStrokeStyle(5, 0xa5d2d7).setDepth(2)
      this.add.rectangle(x + 65, 250, 20, 78, 0xc4e7e8).setDepth(3)
      this.add.line(x + 45, 255, 0, 0, 24, -12, 0x44aa9a, 3).setDepth(4)
      this.add.line(x + 69, 243, 24, -12, 48, 0, 0x44aa9a, 3).setDepth(4)
    }
    this.add.text(3420, 210, 'RECOVERY WARD  |  NIA', { fontFamily: 'system-ui', fontSize: '14px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#bd8159', padding: { x: 12, y: 7 } }).setOrigin(.5).setDepth(4)
  }

  private makeRival(rival: Rival) {
    const runner = this.add.container(rival.x, rival.y).setDepth(rival.y + 20)
    runner.add(this.add.ellipse(0, 1, 52, 15, 0x20394e, .24))
    const shirt = rival.tint
    const skin = rival.id === 'aya' ? 0x9f6046 : 0x82543a
    const trousers = rival.id === 'aya' ? 0x334f7f : 0x355f55
    const leftLeg = this.add.container(-7, -29)
    leftLeg.add(this.add.rectangle(0, 13, 11, 28, trousers).setStrokeStyle(2, 0x273c52))
    leftLeg.add(this.add.ellipse(1, 28, 17, 8, 0xf3e9d9).setStrokeStyle(2, 0x4c5660))
    const rightLeg = this.add.container(7, -29)
    rightLeg.add(this.add.rectangle(0, 13, 11, 28, trousers).setStrokeStyle(2, 0x273c52))
    rightLeg.add(this.add.ellipse(1, 28, 17, 8, 0xf3e9d9).setStrokeStyle(2, 0x4c5660))
    runner.add([leftLeg, rightLeg])
    const leftArm = this.add.container(-14, -57)
    leftArm.add(this.add.rectangle(0, 14, 9, 27, shirt).setStrokeStyle(2, 0x344c59))
    leftArm.add(this.add.circle(0, 29, 5, skin))
    const rightArm = this.add.container(14, -57)
    rightArm.add(this.add.rectangle(0, 14, 9, 27, shirt).setStrokeStyle(2, 0x344c59))
    rightArm.add(this.add.circle(0, 29, 5, skin))
    runner.add([leftArm, rightArm])
    runner.add(this.add.rectangle(0, -51, 33, 37, shirt).setStrokeStyle(3, 0xffffff))
    runner.add(this.add.rectangle(0, -31, 27, 5, 0xffffff, .9))
    runner.add(this.add.rectangle(0, -72, 9, 9, skin))
    runner.add(this.add.circle(0, -84, 15, skin).setStrokeStyle(2, rival.id === 'aya' ? 0x49343c : 0x44352e))
    runner.add(this.add.ellipse(0, -94, rival.id === 'aya' ? 33 : 29, 15, rival.id === 'aya' ? 0x292538 : 0x392f29).setStrokeStyle(2, 0x44343b))
    runner.add(this.add.ellipse(-5, -85, 2.8, 4, 0x20232e))
    runner.add(this.add.ellipse(5, -85, 2.8, 4, 0x20232e))
    runner.add(this.add.arc(0, -78, 5, 10, 170, false, 0x542f32).setStrokeStyle(2, 0x542f32))
    runner.add(this.add.text(0, -111, rival.name, { fontFamily: 'system-ui', fontSize: '11px', fontStyle: 'bold', color: '#ffffff', backgroundColor: rival.id === 'aya' ? '#26786f' : '#9a5c19', padding: { x: 7, y: 4 } }).setOrigin(.5))
    this.tweens.add({ targets: leftLeg, angle: { from: -27, to: 27 }, duration: 190, yoyo: true, repeat: -1 })
    this.tweens.add({ targets: rightLeg, angle: { from: 27, to: -27 }, duration: 190, yoyo: true, repeat: -1 })
    this.tweens.add({ targets: leftArm, angle: { from: 20, to: -24 }, duration: 190, yoyo: true, repeat: -1 })
    this.tweens.add({ targets: rightArm, angle: { from: -24, to: 20 }, duration: 190, yoyo: true, repeat: -1 })
    return runner
  }

  private makeVirus(virus: Virus) {
    const germ = this.add.container(virus.x, virus.y).setDepth(virus.y + 30)
    germ.add(this.add.ellipse(0, 17, 34, 10, 0x27364b, .2))
    germ.add(this.add.circle(0, 0, 23, 0xb570e5, .13).setStrokeStyle(1.5, 0x9451c5, .5))
    germ.add(this.add.image(0, 0, 'germ').setDisplaySize(39, 39))
    germ.add(this.add.text(0, -29, 'VIRUS', { fontFamily: 'system-ui', fontSize: '7px', fontStyle: 'bold', color: '#fff', backgroundColor: '#713d9b', padding: { x: 4, y: 2 } }).setOrigin(.5))
    this.tweens.add({ targets: germ, scale: { from: .97, to: 1.03 }, duration: 430, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    return germ
  }

  private playTone(frequency: number, duration: number, type: OscillatorType = 'sine', volume = .04) {
    const context = this.audioContext
    if (!context || context.state !== 'running') return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const now = context.currentTime
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, now)
    gain.gain.setValueAtTime(volume, now)
    gain.gain.exponentialRampToValueAtTime(.001, now + duration)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(now)
    oscillator.stop(now + duration)
  }

  private startAudio() {
    if (!this.audioContext) {
      const AudioContextConstructor = window.AudioContext
      if (!AudioContextConstructor) return
      this.audioContext = new AudioContextConstructor()
    }
    void this.audioContext.resume()
    if (this.musicInterval !== null) return
    const melody = [523, 659, 784, 659, 587, 698, 880, 698]
    let step = 0
    const playMusicNote = () => {
      this.playTone(melody[step % melody.length], .24, 'triangle', .012)
      if (step % 4 === 0) this.playTone([262, 330, 392, 330][Math.floor(step / 4) % 4], .34, 'sine', .009)
      step++
    }
    playMusicNote()
    this.musicInterval = window.setInterval(playMusicNote, 380)
  }

  startRun() { this.startAudio(); this.stateRef.current.started = true; this.stateRef.current.message = 'Aya and Noah are racing for the packs. Dodge the three viruses while you chase them!'; this.onUpdate(this.stateRef.current) }
  setPaused(paused: boolean) { if (paused) { this.scene.pause(); void this.audioContext?.suspend() } else { this.scene.resume(); void this.audioContext?.resume() } }
  reset() { this.scene.restart() }
  shoot() {
    const state = this.stateRef.current
    if (!state.started || !state.weaponFound || state.ammo <= 0) return
    const targets = [
      ...state.rivals.map(rival => ({ kind: 'rival' as const, item: rival, x: rival.x, y: rival.y - 35 })),
      ...state.viruses.map(virus => ({ kind: 'virus' as const, item: virus, x: virus.x, y: virus.y })),
    ].filter(target => (target.x - this.player.x) * this.facingX > 0 && Math.abs(target.x - this.player.x) < 330 && Math.abs(target.y - (this.player.y - 35)) < 115)
      .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))
    const target = targets[0]
    if (!target) { state.message = 'No chaser in range. Save your foam charge and keep moving.'; this.onUpdate(state); return }
    state.ammo -= 1
    target.item.stunnedFor = 2.4
    target.item.view?.setAlpha(.52)
    if (target.kind === 'rival' && target.item.packId) {
      const pack = state.packs.find(item => item.id === target.item.packId)
      if (pack) {
        pack.state = 'available'
        pack.carrier = null
        pack.sprite?.setPosition(target.item.x, target.item.y - 5).setVisible(true).setDepth(target.item.y + 10)
      }
      target.item.packId = null
    }
    const foam = this.add.circle(this.player.x + this.facingX * 35, this.player.y - 35, 6, 0xb7f4ff).setStrokeStyle(2, 0x55bdcf).setDepth(700)
    this.tweens.add({ targets: foam, x: target.x, y: target.y, alpha: 0, scale: .45, duration: 170, onComplete: () => foam.destroy() })
    const splash = this.add.circle(target.x, target.y, 10, 0xb7f4ff, .85).setDepth(690)
    this.tweens.add({ targets: splash, scale: 3.1, alpha: 0, duration: 360, onComplete: () => splash.destroy() })
    state.message = target.kind === 'rival'
      ? `${target.item.name} is stuck in foam and dropped the pack! ${state.ammo} charge${state.ammo === 1 ? '' : 's'} left.`
      : `Virus slowed by foam! ${state.ammo} charge${state.ammo === 1 ? '' : 's'} left.`
    this.cameras.main.shake(90, .0015)
    this.onUpdate(state)
  }
  interact() {
    const state = this.stateRef.current
    if (state.stage === 'failed' || state.stage === 'complete' || !state.started) return
    const rival = state.rivals.find(bot => bot.packId && Math.hypot(bot.x - state.playerX, bot.y - this.player.y) < 124)
    if (!rival?.packId) { state.message = 'Run up to the rival carrying a pack. When TAKE IT BACK appears, press E.'; this.onUpdate(state); return }
    const pack = state.packs.find(item => item.id === rival.packId)
    if (!pack) return
    pack.state = 'secured'; pack.carrier = null; pack.sprite?.setVisible(false)
    rival.packId = null
    state.secured.push(pack.id)
    this.playTone(880, .12, 'triangle', .06)
    state.message = `${pack.label} recovered from ${rival.name}! Keep moving before they catch you again.`
    this.afterPlayerSupplyChange()
    this.onUpdate(state)
  }

  private afterPlayerSupplyChange() {
    const state = this.stateRef.current
    if (state.secured.length === state.packs.length) {
      state.stage = 'deliver'
      state.message = "All five care packs secured! Take them to Nia's recovery room."
    }
  }

  private lose(message: string) {
    const state = this.stateRef.current
    if (state.stage === 'failed' || state.stage === 'complete') return
    state.stage = 'failed'; state.message = message; state.started = false
    state.rivals.forEach(rival => { rival.view?.setAlpha(.55) })
    this.onUpdate(state)
  }

  update(_time: number, deltaMs: number) {
    const state = this.stateRef.current
    if (!state.started || state.stage === 'failed' || state.stage === 'complete') return
    const dt = Math.min(deltaMs / 1000, .04)
    this.elapsedSeconds += dt
    state.seconds = Math.max(0, TIME_LIMIT - this.elapsedSeconds)
    if (state.seconds <= 0) { this.lose("Nia did not receive the care supplies in time. She died. The mission is lost."); return }

    const control = this.controlsRef.current
    const keys = this.heldKeysRef.current
    const left = control.left || keys.has('arrowleft') || keys.has('a')
    const right = control.right || keys.has('arrowright') || keys.has('d')
    const up = control.up || keys.has('arrowup') || keys.has('w')
    const down = control.down || keys.has('arrowdown') || keys.has('s')
    const running = control.run || keys.has('shift') || keys.has(' ')
    const interactDown = keys.has('e')
    const fireDown = keys.has('f')
    if (interactDown && !this.interactionWasDown) this.interact()
    if (fireDown && !this.fireWasDown) this.shoot()
    this.interactionWasDown = interactDown
    this.fireWasDown = fireDown
    let dx = Number(right) - Number(left); let dy = Number(down) - Number(up)
    if (dx && dy) { dx *= .7071; dy *= .7071 }
    const speed = running ? 190 : 178
    const nextX = Phaser.Math.Clamp(this.player.x + dx * speed * dt, 38, LEVEL_LENGTH - 35)
    const routeY = routeCenter(nextX)
    this.player.x = nextX
    this.player.y = Phaser.Math.Clamp(this.player.y + dy * speed * dt, PLAYFIELD_TOP, routeY + ROUTE_HALF_HEIGHT)
    if (dx) this.facingX = Math.sign(dx)
    state.playerX = this.player.x
    state.playerY = this.player.y
    this.player.setFlipX(dx < 0).setDepth(this.player.y + 20)
    if (dx || dy) {
      const frame = Math.floor(this.elapsedSeconds * (running ? 12 : 8)) % 4
      this.player.setTexture(`kemi-${frame}`)
    } else this.player.setTexture('kemi-0')

    // Kemi gets first claim when both arrive during the same update.
    for (const pack of state.packs) {
      if (pack.state !== 'available') continue
      if (Math.hypot(this.player.x - pack.x, this.player.y - pack.y) < 43) {
        pack.state = 'secured'; pack.sprite?.setVisible(false); state.secured.push(pack.id)
        this.playTone(880, .12, 'triangle', .06)
        state.message = `${pack.label} secured! Aya and Noah are still after the other supplies.`
        this.afterPlayerSupplyChange()
      }
    }

    if (!state.weaponFound && Math.hypot(this.player.x - this.foamPickup.x, this.player.y - this.foamPickup.y) < 52) {
      state.weaponFound = true
      state.ammo = 4
      this.foamPickup.setVisible(false)
      this.playTone(660, .1, 'sine', .055)
      window.setTimeout(() => this.playTone(990, .16, 'sine', .045), 100)
      state.message = 'Foam sprayer found! Press F or tap FIRE to slow a virus or make a rival drop a pack.'
    }

    for (const rival of state.rivals) {
      if (state.stage === 'deliver') continue
      if (rival.stunnedFor > 0) {
        rival.stunnedFor = Math.max(0, rival.stunnedFor - dt)
        rival.view?.setAlpha(rival.stunnedFor > 0 ? .52 : 1)
        rival.y = Phaser.Math.Clamp(rival.y, routeCenter(rival.x) - ROUTE_HALF_HEIGHT, routeCenter(rival.x) + ROUTE_HALF_HEIGHT)
        rival.view?.setPosition(rival.x, rival.y)
        continue
      }
      if (!rival.packId) {
        const target = state.packs.filter(pack => pack.state === 'available').sort((a, b) => Math.hypot(a.x - rival.x, a.y - rival.y) - Math.hypot(b.x - rival.x, b.y - rival.y))[0]
        if (!target) { rival.x += rival.speed * dt; rival.y = Phaser.Math.Clamp(rival.y, routeCenter(rival.x) - ROUTE_HALF_HEIGHT, routeCenter(rival.x) + ROUTE_HALF_HEIGHT); rival.view?.setPosition(rival.x, rival.y); continue }
        const rx = target.x - rival.x; const ry = target.y - rival.y; const length = Math.max(1, Math.hypot(rx, ry))
        rival.x += rx / length * rival.speed * dt; rival.y += ry / length * rival.speed * dt
        rival.y = Phaser.Math.Clamp(rival.y, routeCenter(rival.x) - ROUTE_HALF_HEIGHT, routeCenter(rival.x) + ROUTE_HALF_HEIGHT)
        if (length < 35) {
          target.state = 'carried'; target.carrier = rival.id; rival.packId = target.id
          if (target.sprite) this.tweens.killTweensOf(target.sprite)
          state.message = `${rival.name} snatched ${target.label}! Chase them and press E to recover it.`
          this.playTone(740, .12, 'square', .045)
          window.setTimeout(() => this.playTone(370, .2, 'triangle', .055), 90)
          this.cameras.main.shake(140, .003)
        }
      } else {
        // Kemi has a small speed advantage, including when a rival carries a pack.
        rival.x += (rival.speed + 2) * dt
        if (rival.x >= FINISH_X - 35) { this.lose(`${rival.name} escaped with a care pack. Nia did not receive the supplies in time. She died. The mission is lost.`); return }
      }
      rival.view?.setPosition(rival.x, rival.y).setDepth(rival.y + 20)
      if (rival.packId) {
        const pack = state.packs.find(item => item.id === rival.packId)
        pack?.sprite?.setPosition(rival.x + 25, rival.y - 4).setVisible(true).setDepth(rival.y + 19)
      }
    }

    this.virusInvulnerability = Math.max(0, this.virusInvulnerability - dt)
    this.player.setAlpha(this.virusInvulnerability > 0 && Math.floor(this.elapsedSeconds * 12) % 2 === 0 ? .4 : 1)
    for (const virus of state.viruses) {
      if (virus.stunnedFor > 0) {
        virus.stunnedFor = Math.max(0, virus.stunnedFor - dt)
        virus.view?.setAlpha(virus.stunnedFor > 0 ? .52 : 1)
        continue
      }
      const vx = this.player.x - virus.x
      const vy = this.player.y - virus.y
      const distance = Math.max(1, Math.hypot(vx, vy))
      virus.x += vx / distance * virus.speed * dt
      virus.y = Phaser.Math.Clamp(virus.y + vy / distance * virus.speed * dt, PLAYFIELD_TOP + 28, routeCenter(virus.x) + ROUTE_HALF_HEIGHT)
      virus.view?.setPosition(virus.x, virus.y).setDepth(virus.y + 30)
      if (distance < 51 && this.virusInvulnerability <= 0) {
        this.playTone(155, .28, 'sawtooth', .09)
        this.playTone(95, .36, 'triangle', .075)
        state.lives = Math.max(0, state.lives - 1)
        this.virusInvulnerability = 1.15
        virus.x = Phaser.Math.Clamp(this.player.x + 180, 35, LEVEL_LENGTH - 35)
        virus.y = Phaser.Math.Clamp(this.player.y + (virus.id === 'germ-b' ? -95 : 95), 255, 500)
        virus.view?.setPosition(virus.x, virus.y)
        this.cameras.main.shake(170, .004)
        if (state.lives <= 0) { this.lose('The viruses caught Kemi. Nia still needs the care packs. The mission is lost.'); return }
        state.message = `A virus caught Kemi! ${state.lives} ${state.lives === 1 ? 'life' : 'lives'} left — keep moving and dodge them.`
      }
    }

    const zone = this.player.x < 900 ? 'ADMISSIONS' : this.player.x < 1900 ? 'THE LONG CORRIDOR' : this.player.x < 2850 ? 'SUPPLY PHARMACY' : 'RECOVERY WARD'
    state.zone = zone
    if (state.stage === 'deliver' && this.player.x >= FINISH_X) {
      state.stage = 'complete'; state.started = false; state.message = "Nia's nurse has every sealed care pack. You won the supply run!"
      if (this.musicInterval !== null) window.clearInterval(this.musicInterval)
      this.musicInterval = null
      this.onUpdate(state)
      this.lastSnapshot = _time
      return
    }
    if (_time - this.lastSnapshot > 120) { this.onUpdate(state); this.lastSnapshot = _time }
  }
}

type SceneApi = { startRun: () => void; setPaused: (paused: boolean) => void; interact: () => void; shoot: () => void; reset: () => void }
type Props = { onBack: () => void; onComplete: () => void }

export default function HospitalRunMission({ onBack, onComplete }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<SceneApi | null>(null)
  const controlsRef = useRef<Controls>({ up: false, down: false, left: false, right: false, run: false })
  const heldKeysRef = useRef(new Set<string>())
  const stateRef = useRef<RunState>(makeRunState())
  const [state, setState] = useState<RunState>({ ...stateRef.current, packs: stateRef.current.packs.map(pack => ({ ...pack, sprite: undefined })), rivals: stateRef.current.rivals.map(rival => ({ ...rival, view: undefined })), viruses: stateRef.current.viruses.map(virus => ({ ...virus, view: undefined })) })
  const [paused, setPaused] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  const rewardSent = useRef(false)

  useEffect(() => {
    if (state.stage === 'complete' && !rewardSent.current) { rewardSent.current = true; onComplete() }
  }, [state.stage, onComplete])

  useEffect(() => {
    const parent = mountRef.current
    if (!parent) return
    stateRef.current = makeRunState()
    setState({ ...stateRef.current, packs: stateRef.current.packs.map(pack => ({ ...pack })), rivals: stateRef.current.rivals.map(rival => ({ ...rival })), viruses: stateRef.current.viruses.map(virus => ({ ...virus })) })
    const game = new Phaser.Game({
      type: Phaser.AUTO, parent, width: WIDTH, height: HEIGHT, backgroundColor: '#fff0ce',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      physics: { default: 'arcade', arcade: { debug: false, gravity: { x: 0, y: 0 } } },
      render: { antialias: true, roundPixels: true }, scene: [new HospitalRunScene(stateRef, controlsRef, heldKeysRef, next => setState({ ...next, packs: next.packs.map(pack => ({ ...pack, sprite: undefined })), rivals: next.rivals.map(rival => ({ ...rival, view: undefined })), viruses: next.viruses.map(virus => ({ ...virus, view: undefined })) }), scene => {
        sceneRef.current = { startRun: () => scene.startRun(), setPaused: pausedState => scene.setPaused(pausedState), interact: () => scene.interact(), shoot: () => scene.shoot(), reset: () => scene.reset() }
        setSceneReady(true)
      })],
    })
    return () => { sceneRef.current = null; controlsRef.current = { up: false, down: false, left: false, right: false, run: false }; game.destroy(true) }
  }, [])

  useEffect(() => {
    const directions: Record<string, keyof Pick<Controls, 'up' | 'down' | 'left' | 'right' | 'run'>> = {
      arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', shift: 'run', ' ': 'run',
    }
    const down = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (!stateRef.current.started) return
      if (key in directions || key === 'e' || key === 'f') event.preventDefault()
      heldKeysRef.current.add(key)
    }
    const up = (event: KeyboardEvent) => { heldKeysRef.current.delete(event.key.toLowerCase()) }
    const clear = () => { heldKeysRef.current.clear(); controlsRef.current = { up: false, down: false, left: false, right: false, run: false } }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear); clear() }
  }, [])

  useEffect(() => { sceneRef.current?.setPaused(paused) }, [paused])
  const press = (event: ReactPointerEvent<HTMLButtonElement>, direction: keyof Controls, value: boolean) => {
    event.preventDefault()
    if (value) {
      try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Pointer capture is unavailable in some embedded browsers. */ }
    }
    controlsRef.current[direction] = value
  }
  const start = () => { heldKeysRef.current.clear(); controlsRef.current = { up: false, down: false, left: false, right: false, run: false }; sceneRef.current?.startRun() }
  const restart = () => { heldKeysRef.current.clear(); controlsRef.current = { up: false, down: false, left: false, right: false, run: false }; setPaused(false); sceneRef.current?.reset() }
  const progressPercent = Math.round(state.secured.length / packInfo.length * 100)
  const nearbyThief = state.stage === 'collect' && state.rivals.find(rival => rival.packId && Math.hypot(rival.x - state.playerX, rival.y - state.playerY) < 124)

  return <section className="hospital-run-overlay" aria-label="Hospital Supply Run">
    <div className="hospital-run-shell">
      <header className="hospital-run-topbar"><button className="hospital-back" onClick={onBack}><ArrowLeft size={17}/> Back to missions</button><span className="hospital-run-brand"><HeartPulse size={16}/> PEERCARE HEALTH QUEST</span><span className="hospital-level">LEVEL 04 | HOSPITAL RUN</span></header>
      <div className="hospital-run-heading"><div><span>THE LONG WAY TO NIA</span><h1>Hospital Supply Run</h1><p>Collect five care packs and beat Aya and Noah to Nia. Get there before time runs out—her life is at stake.</p></div><div className="hospital-story-chip"><PackageCheck size={19}/><span><b>Two human rivals + three viruses</b><small>Race for supplies while staying clear of germs</small></span></div></div>
      <section className="hospital-game-card" aria-label="Hospital supply race">
        <div className="hospital-game-hud"><div className="hospital-hud-title"><HeartPulse size={18}/><span><b>CARE PACKS</b><small>{state.stage === 'deliver' || state.stage === 'complete' ? 'All supplies secured' : 'Secure all five'}</small></span></div><div className="hospital-pack-track" aria-label={`${state.secured.length} of five care packs secured`}>{packInfo.map((pack, index) => <span className={state.secured.includes(pack.id) ? 'is-secured' : ''} key={pack.id}><i>{state.secured.includes(pack.id) ? <Check size={13}/> : String.fromCharCode(65 + index)}</i></span>)}</div><div className="hospital-virus-lives" aria-label={`${state.lives} of 4 lives remaining`}><span>AVOID VIRUSES</span>{Array.from({ length: 4 }, (_, index) => <Heart key={index} size={15} fill={index < state.lives ? 'currentColor' : 'none'} className={index < state.lives ? 'life-active' : 'life-lost'}/>)}</div><div className={`hospital-timer ${state.seconds < 10 ? 'is-urgent' : ''}`}><Timer size={15}/>{Math.floor(state.seconds / 60)}:{String(Math.floor(state.seconds % 60)).padStart(2, '0')}</div><button className="hospital-pause" disabled={!sceneReady || !state.started || state.stage === 'complete' || state.stage === 'failed'} onClick={() => setPaused(value => !value)} aria-label={paused ? 'Resume mission' : 'Pause mission'}>{paused ? <Play size={16}/> : <Pause size={16}/>}</button></div>
        <div className="hospital-mission-brief"><b>MISSION</b><span>Get all 5 care packs to Nia within 90 seconds. You have 4 lives. Avoid viruses, and use the foam sprayer to stun chasers.</span></div>
        <div className="hospital-stage"><div ref={mountRef} className="hospital-phaser"/>
          <div className="hospital-zone-chip"><span/>{state.zone}</div>
          {state.stage === 'deliver' && <div className="hospital-deliver-chip"><BadgeCheck size={16}/> All packs secured | reach the recovery room</div>}
          {nearbyThief && <div className="hospital-reclaim-prompt" role="status"><b>{nearbyThief.name} has a care pack!</b><span>PRESS E / TAKE IT BACK</span></div>}
          {(state.stage === 'failed' || state.stage === 'complete') && <div className="hospital-result-scrim"><div className={`hospital-result-card ${state.stage === 'complete' ? 'is-win' : ''}`}><span className="hospital-result-icon">{state.stage === 'complete' ? <Sparkles size={28}/> : <HeartPulse size={28}/>}</span><small>{state.stage === 'complete' ? 'RACE WON' : 'MISSION LOST'}</small><h2>{state.stage === 'complete' ? 'You reached Nia in time!' : 'Nia needs urgent help'}</h2><p>{state.stage === 'complete' ? 'You beat Aya and Noah, recovered all five sealed care packs, and got them to Nia’s nurse. The care team can take it from here.' : state.message}</p>{state.stage === 'complete' ? <div className="hospital-reward"><Sparkles size={17}/><b>+150 XP</b><span>Care Team Champion</span></div> : <button className="hospital-action" onClick={restart}><RotateCcw size={16}/> Try the race again</button>}<button className="hospital-return" onClick={onBack}>{state.stage === 'complete' ? 'Return to missions' : 'Back to missions'}</button></div></div>}
          {!state.started && state.stage !== 'failed' && state.stage !== 'complete' && <div className="hospital-start-scrim"><div className="hospital-start-card"><span className="hospital-start-icon"><PackageCheck size={25}/></span><small>HOSPITAL ROOMS / RIVAL RACE / VIRUS CHASE</small><h2>Get the supplies to Nia first.</h2><p>Follow the winding route through hospital offices. Collect five packs and reach Nia's nurse within 90 seconds. Beat Aya and Noah, recover stolen packs, and dodge the three viruses. You have 4 lives. Find the four-charge foam sprayer to briefly stun a chaser.</p><div className="hospital-key-hint"><span>W A S D / ARROWS</span> Move <i>|</i><span>SHIFT</span> Run <i>|</i><span>E</span> Take back <i>|</i><span>F</span> Fire foam</div><button className="hospital-action" onClick={start} disabled={!sceneReady}><Play size={16} fill="currentColor"/>{sceneReady ? ' Start the supply run' : ' Preparing game…'}</button><button className="hospital-return" onClick={onBack}>Back to missions</button></div></div>}
          {paused && <div className="hospital-pause-scrim"><div><Pause size={25}/><h2>Race paused</h2><p>Your position and supplies are safe.</p><button className="hospital-action" onClick={() => setPaused(false)}><Play size={16}/> Resume race</button></div></div>}
          {state.started && <div className="hospital-race-message" role="status">{state.message}</div>}
        </div>
        <div className="hospital-controls"><div className="hospital-desktop-hint"><span>W A S D / ARROWS</span> move <i>|</i><span>SHIFT</span> run <i>|</i><span>F</span> fire</div><div className="hospital-mobile-pad" aria-label="Touch movement controls"><button className="pad-up" aria-label="Move up" onPointerDown={event => press(event, 'up', true)} onPointerUp={event => press(event, 'up', false)} onPointerCancel={event => press(event, 'up', false)} onLostPointerCapture={event => press(event, 'up', false)}><ArrowUp size={20}/></button><button className="pad-left" aria-label="Move left" onPointerDown={event => press(event, 'left', true)} onPointerUp={event => press(event, 'left', false)} onPointerCancel={event => press(event, 'left', false)} onLostPointerCapture={event => press(event, 'left', false)}><ArrowLeft size={20}/></button><span className="pad-center">*</span><button className="pad-right" aria-label="Move right" onPointerDown={event => press(event, 'right', true)} onPointerUp={event => press(event, 'right', false)} onPointerCancel={event => press(event, 'right', false)} onLostPointerCapture={event => press(event, 'right', false)}><ArrowRight size={20}/></button><button className="pad-down" aria-label="Move down" onPointerDown={event => press(event, 'down', true)} onPointerUp={event => press(event, 'down', false)} onPointerCancel={event => press(event, 'down', false)} onLostPointerCapture={event => press(event, 'down', false)}><ArrowDown size={20}/></button></div><button className="pad-run" aria-label="Run" onPointerDown={event => press(event, 'run', true)} onPointerUp={event => press(event, 'run', false)} onPointerCancel={event => press(event, 'run', false)} onLostPointerCapture={event => press(event, 'run', false)}>RUN</button><button className="hospital-shoot" onClick={() => sceneRef.current?.shoot()} disabled={!state.started || !state.weaponFound || state.ammo <= 0} aria-label={state.weaponFound ? `Fire foam sprayer, ${state.ammo} shots left` : 'Find the foam sprayer'}><Crosshair size={17}/><span>{state.weaponFound ? `FIRE · ${state.ammo}` : 'FIND SPRAYER'}</span></button><button className={`hospital-interact ${nearbyThief ? 'is-ready' : ''}`} onClick={() => sceneRef.current?.interact()} disabled={!state.started || state.stage !== 'collect'}>E <span>{nearbyThief ? 'Take the stolen pack back!' : 'Recover a stolen pack'}</span></button><div className="hospital-progress-summary"><span>{state.stage === 'deliver' ? 'Now reach Nia’s nurse' : `${state.secured.length} / ${packInfo.length} care packs`}</span><div><i style={{ width: `${progressPercent}%` }}/></div></div></div>
      </section>
      <footer className="hospital-run-footer">Aya and Noah are after the same supplies. Get each pack to Nia’s nurse before they can run it out of reach.</footer>
    </div>
  </section>
}
