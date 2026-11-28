import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { ArrowLeft, ArrowRight, BadgeCheck, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, Heart, Pause, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react'
import type { Direction, QuestSnapshot, QuestWorld } from './game/types'
import { interactWithGoal, pressDirection } from './game/mission'
import { createWorld, getMission, MISSIONS, type MissionId } from './game/scene'
import { snapshot } from './game/world'
import { createQuestPhaserGame, type PhaserQuestScene } from './game/PhaserQuestScene'
import HospitalRunMission from './HospitalRunMission'
import './healthQuest.css'

type Progress = { xp: number; cleanHandsBadge: boolean; nextMissionUnlocked: boolean; relativeCareUnlocked: boolean; hospitalRunUnlocked: boolean; hospitalRunComplete: boolean }
const PROGRESS_KEY = 'peercare-health-quest-progress-v1'
const directionArrow: Record<Direction, string> = { up: '↑', down: '↓', left: '←', right: '→' }

function readProgress(): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null')
    return { xp: Math.max(0, Number(saved?.xp) || 0), cleanHandsBadge: Boolean(saved?.cleanHandsBadge), nextMissionUnlocked: Boolean(saved?.nextMissionUnlocked), relativeCareUnlocked: Boolean(saved?.relativeCareUnlocked), hospitalRunUnlocked: Boolean(saved?.hospitalRunUnlocked), hospitalRunComplete: Boolean(saved?.hospitalRunComplete) }
  } catch { return { xp: 0, cleanHandsBadge: false, nextMissionUnlocked: false, relativeCareUnlocked: false, hospitalRunUnlocked: false, hospitalRunComplete: false } }
}

export default function HealthQuest({ back }: { back: () => void }) {
  const gameMountRef = useRef<HTMLDivElement>(null)
  const phaserSceneRef = useRef<PhaserQuestScene | null>(null)
  const [selectedMission, setSelectedMission] = useState<MissionId>('clean-hands')
  const worldRef = useRef<QuestWorld>(createWorld('clean-hands'))
  const touchDirectionsRef = useRef(new Map<number, Direction>())
  const pausedRef = useRef(false)
  const rewardAppliedRef = useRef(false)
  const [game, setGame] = useState<QuestSnapshot>(snapshot(worldRef.current))
  const [paused, setPaused] = useState(false)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<Progress>(readProgress)
  const [hospitalRunOpen, setHospitalRunOpen] = useState(false)
  const hospitalWasPausedRef = useRef(false)

  const changePaused = (next: boolean) => {
    pausedRef.current = next
    phaserSceneRef.current?.setPaused(next)
    setPaused(next)
    if (next) {
      worldRef.current.keys.clear()
      setRunning(false)
    }
  }

  useEffect(() => { pausedRef.current = paused }, [paused])
  useEffect(() => { worldRef.current.running = running }, [running])
  useEffect(() => {
    const parent = gameMountRef.current
    if (!parent) return
    worldRef.current = createWorld(selectedMission)
    setGame(snapshot(worldRef.current))
    const phaserGame = createQuestPhaserGame(parent, worldRef, pausedRef, world => setGame(snapshot(world)), scene => { phaserSceneRef.current = scene })
    return () => { phaserSceneRef.current = null; phaserGame.destroy(true) }
  }, [selectedMission])

  useEffect(() => {
    const releaseKeys = () => {
      worldRef.current.keys.clear()
      touchDirectionsRef.current.clear()
      setRunning(false)
    }
    window.addEventListener('blur', releaseKeys)
    return () => window.removeEventListener('blur', releaseKeys)
  }, [])

  useEffect(() => {
    if (game.complete && !rewardAppliedRef.current) {
      rewardAppliedRef.current = true
      setProgress(current => {
        const updated = { ...current, xp: current.xp + 150, cleanHandsBadge: current.cleanHandsBadge || selectedMission === 'clean-hands', nextMissionUnlocked: current.nextMissionUnlocked || selectedMission === 'clean-hands', relativeCareUnlocked: current.relativeCareUnlocked || selectedMission === 'rainbow-snack', hospitalRunUnlocked: current.hospitalRunUnlocked || selectedMission === 'relative-care' }
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(updated))
        return updated
      })
    }
  }, [game.complete, selectedMission])

  const sendDirection = useCallback((direction: Direction) => {
    if (pausedRef.current) return
    const world = worldRef.current
    if (world.stage === 'wash') {
      if (phaserSceneRef.current) phaserSceneRef.current.direction(direction)
      else pressDirection(world, direction)
    } else if (world.stage === 'treat') {
      const mission = getMission(world.missionId)
      const nearPatient = Math.hypot(world.player.x - mission.goal.x, world.player.y - mission.goal.y) <= (mission.interactionRadius ?? 82)
      const nextStep = mission.lesson[world.washStep]
      if (phaserSceneRef.current) phaserSceneRef.current.direction(direction)
      else if (nearPatient && nextStep?.direction === direction) pressDirection(world, direction)
      else world.keys.add(direction)
    } else world.keys.add(direction)
  }, [])

  const keyDirection = (key: string): Direction | null => ({ ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' } as Record<string, Direction>)[key] || null

  const onKeyDown = (event: KeyboardEvent | ReactKeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement | null
    if (target?.matches('input, textarea, select, [contenteditable="true"]')) return
    const direction = keyDirection(event.key)
    if (!direction && ![' ', 'Shift', 'e', 'E'].includes(event.key)) return
    event.preventDefault()
    if (pausedRef.current) return
    if (!worldRef.current.started) return
    if (event.repeat) return
    if (direction) sendDirection(direction)
    if (event.key === ' ' || event.key === 'Shift') setRunning(true)
    if (event.key === 'e' || event.key === 'E') {
      if (phaserSceneRef.current) phaserSceneRef.current.interact()
      else interactWithGoal(worldRef.current)
    }
  }

  useEffect(() => {
    const onWindowKeyDown = (event: KeyboardEvent) => onKeyDown(event)
    const onKeyUp = (event: KeyboardEvent) => {
      const direction = keyDirection(event.key)
      if (direction) worldRef.current.keys.delete(direction)
      if (event.key === ' ' || event.key === 'Shift') setRunning(false)
    }
    const clear = () => { worldRef.current.keys.clear(); setRunning(false) }
    window.addEventListener('keydown', onWindowKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clear)
    return () => { window.removeEventListener('keydown', onWindowKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', clear) }
  }, [])

  const touchStart = (event: ReactPointerEvent<HTMLButtonElement>, direction: Direction) => {
    event.preventDefault()
    if (pausedRef.current || !worldRef.current.started) return
    touchDirectionsRef.current.set(event.pointerId, direction)
    event.currentTarget.setPointerCapture(event.pointerId)
    sendDirection(direction)
  }
  const touchEnd = (event: ReactPointerEvent<HTMLButtonElement>, direction: Direction) => {
    event.preventDefault()
    touchDirectionsRef.current.delete(event.pointerId)
    if (![...touchDirectionsRef.current.values()].includes(direction)) {
      worldRef.current.keys.delete(direction)
    }
  }
  const runTouchStart = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (pausedRef.current || !worldRef.current.started) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setRunning(true)
  }
  const runTouchEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    setRunning(false)
  }

  const restart = () => {
    worldRef.current = createWorld(selectedMission)
    phaserSceneRef.current?.resetMissionVisuals()
    rewardAppliedRef.current = false
    setGame(snapshot(worldRef.current))
    changePaused(false)
    setRunning(false)
  }

  const startMission = () => {
    if (phaserSceneRef.current) phaserSceneRef.current.startMission()
    else {
      worldRef.current.started = true
      worldRef.current.message = getMission(selectedMission).start
      worldRef.current.messageTime = 4
      setGame(snapshot(worldRef.current))
    }
  }

  const switchMission = (missionId: MissionId) => {
    worldRef.current = createWorld(missionId)
    setGame(snapshot(worldRef.current))
    rewardAppliedRef.current = false
    setSelectedMission(missionId)
    changePaused(false)
  }

  const useGoal = () => {
    if (phaserSceneRef.current) phaserSceneRef.current.interact()
    else interactWithGoal(worldRef.current)
    setGame(snapshot(worldRef.current))
  }

  const mission = getMission(selectedMission)
  const washStep = mission.lesson[game.washStep]
  const nearTreatmentTarget = Math.hypot(worldRef.current.player.x - mission.goal.x, worldRef.current.player.y - mission.goal.y) <= (mission.interactionRadius ?? 82)
  const collected = new Set(worldRef.current.items.filter(item => item.collected).map(item => item.id))
  const missionOptions = Object.values(MISSIONS)
  const openHospitalRun = () => {
    hospitalWasPausedRef.current = paused
    if (!paused) changePaused(true)
    setHospitalRunOpen(true)
  }
  const closeHospitalRun = () => {
    setHospitalRunOpen(false)
    if (!hospitalWasPausedRef.current) changePaused(false)
  }
  const completeHospitalRun = () => setProgress(current => {
    if (current.hospitalRunComplete) return current
    const updated = { ...current, xp: current.xp + 150, hospitalRunComplete: true }
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(updated))
    return updated
  })

  return <section className="quest-page" aria-label="PeerCare Health Quest">
    <div className="quest-page-inner">
      <div className="quest-nav-row">
        <button className="quest-back" onClick={back}><ArrowLeft size={17}/> Back to PeerCare</button>
        <div className="quest-player-progress"><Sparkles size={15}/><span>{progress.xp} XP</span>{progress.cleanHandsBadge && <span className="quest-badge-mini"><BadgeCheck size={15}/> Clean Hands</span>}</div>
      </div>

      <section className="quest-intro-row">
        <div className="quest-brand-mark" aria-hidden="true"><img src="/game-assets/quest-logo.svg" alt=""/></div>
        <div className="quest-title-copy"><span className="quest-eyebrow">PEERCARE HEALTH QUEST</span><h1>{mission.title}</h1><p>{mission.opening}</p></div>
        <div className="quest-level-pill"><span className="quest-level-dot"/> LEVEL {selectedMission === 'clean-hands' ? '1' : selectedMission === 'rainbow-snack' ? '2' : '3'} <b>·</b> {mission.location}</div>
      </section>

      <section className="quest-mission-picker" aria-label="Choose a mission">
        {missionOptions.map((option, index) => {
          const locked = (option.id === 'rainbow-snack' && !progress.nextMissionUnlocked) || (option.id === 'relative-care' && !progress.relativeCareUnlocked)
          return <button key={option.id} className={`quest-mission-card ${selectedMission === option.id ? 'is-selected' : ''}`} disabled={locked} aria-pressed={selectedMission === option.id} onClick={() => switchMission(option.id)}>
            <span className={`quest-mission-art mission-art-${option.id}`}><i>{index === 0 ? '\u00e2\u0153\u00a6' : '\u00e2\u0153\u00bf'}</i><b>{index === 0 ? '\u00e2\u0153\u2039' : '\u00f0\u0178\u008d\u017d'}</b></span>
            <span className="quest-mission-copy"><small>{locked ? `LOCKED - COMPLETE LEVEL ${option.id === 'relative-care' ? '2' : '1'}` : `LEVEL 0${index + 1} - ${option.location}`}</small><b>{option.title}</b><em>{option.objective}</em></span>
            <span className="quest-mission-state">{locked ? 'LOCKED' : selectedMission === option.id ? 'PLAYING' : 'PLAY'}</span>
          </button>
        })}
        <button className="quest-mission-card quest-hospital-card" disabled={!progress.hospitalRunUnlocked} aria-label={progress.hospitalRunUnlocked ? 'Play Hospital Supply Run' : 'Hospital Supply Run locked; complete Nia Needs a Helping Hand first'} onClick={openHospitalRun}>
          <span className="quest-mission-art hospital-mission-art"><i>+</i><b>H</b></span>
          <span className="quest-mission-copy"><small>{progress.hospitalRunUnlocked ? 'LEVEL 04 · HOSPITAL RUN' : 'LOCKED · COMPLETE LEVEL 03'}</small><b>Hospital Supply Run</b><em>Race the courier bots through four connected hospital areas.</em></span>
          <span className="quest-mission-state">{!progress.hospitalRunUnlocked ? 'LOCKED' : progress.hospitalRunComplete ? 'REPLAY' : 'PLAY'}</span>
        </button>
      </section>

      <div className="quest-objective"><span className="quest-objective-icon"><Sparkles size={17}/></span><span><b>YOUR MISSION</b><small>{mission.objective}</small></span><span className="quest-counter">{game.collected}<i>/</i>{mission.items.length} <small>ITEMS</small></span></div>

      <section className="quest-game-card" aria-label={`Playable ${mission.location.toLowerCase()} adventure`}>
        <div className="quest-game-hud">
          <div className="quest-hud-title"><span className="quest-hud-mark"><img src="/game-assets/quest-logo.svg" alt=""/></span><span><b>PeerCare Health Quest</b><small>{mission.title}</small></span></div>
          <div className="quest-hud-collected" aria-label={`${game.collected} of ${mission.items.length} items collected`}>
            {mission.items.map(item => <span className={`quest-item-chip ${collected.has(item.id) ? 'is-collected' : ''}`} key={item.id} title={item.label}><img src={`/game-assets/${item.asset}`} alt=""/>{collected.has(item.id) && <i><Check size={10}/></i>}</span>)}
          </div>
          <div className="quest-hud-stats"><span className="quest-hearts" aria-label={`${game.health} hearts remaining`}>{[0, 1, 2].map(index => <Heart key={index} size={17} fill={index < game.health ? 'currentColor' : 'none'} className={index < game.health ? 'heart-active' : 'heart-empty'}/>)}</span><span className="quest-score"><Sparkles size={14}/>{game.score}</span>{game.timeRemaining !== null && game.stage === 'collect' && <span className={`quest-timer ${game.timeRemaining <= 20 ? 'is-urgent' : ''}`} aria-label={`${game.timeRemaining} seconds to find the care kit`}><Clock size={13}/>{Math.floor(game.timeRemaining / 60)}:{String(game.timeRemaining % 60).padStart(2, '0')}</span>}<button className="quest-pause-button" onClick={() => changePaused(!paused)} aria-label={paused ? 'Resume game' : 'Pause game'}>{paused ? <Play size={16} fill="currentColor"/> : <Pause size={16} fill="currentColor"/>}</button></div>
        </div>
        <div className="quest-canvas-wrap">
          <div ref={gameMountRef} className="quest-canvas quest-phaser-root" role="img" aria-label={`Kemi explores the ${mission.location.toLowerCase()}. Use the arrow keys or WASD to move, Shift to run, and E at the goal.`} />
          {!game.started && <div className="quest-intro-scrim"><div className="quest-intro-card" role="dialog" aria-modal="true" aria-labelledby="quest-intro-title"><img className="quest-intro-kemi" src="/game-assets/kemi-walk-0.svg" alt="Kemi, ready to run"/><span className="quest-eyebrow">KEMI NEEDS YOUR HELP</span><h2 id="quest-intro-title">{mission.title}</h2><p>{mission.opening}</p><ol><li><b>{mission.id === 'relative-care' ? 'Collect five sealed care packs' : 'Collect five items'}</b><span>{mission.objective}</span></li><li><b>Dodge the {mission.hazardName}</b><span>Keep all three hearts.</span></li><li><b>Follow the arrow to the {mission.goalName}</b><span>Press E, then complete {mission.lesson.length} steps.</span></li></ol><button className="quest-primary-button" onClick={startMission}><Play size={16} fill="currentColor"/> Start the mission</button></div></div>}
          {game.started && game.stage === 'collect' && game.collected === mission.items.length && <button className="quest-goal-interact" onClick={useGoal}><span className="quest-goal-key">E</span>{selectedMission === 'clean-hands' ? 'Start handwashing' : selectedMission === 'rainbow-snack' ? 'Build your picnic snack' : 'Start Nia’s care plan'}<ArrowRight size={16}/></button>}
          {game.started && game.stage === 'treat' && nearTreatmentTarget && washStep && <div className="quest-treatment-prompt" role="status"><span>PRESS <b>{directionArrow[washStep.direction]}</b></span><strong>{washStep.name}</strong><small>Stay close to Nia · the germ sprites are still moving</small></div>}
          {game.started && game.stage === 'treat' && !nearTreatmentTarget && <div className="quest-treatment-away" role="status">Run back to Nia’s bedside when the path is clear.</div>}
          {game.started && game.messageTime !== 0 && game.message && <div className={`quest-world-message ${game.stage === 'complete' ? 'message-success' : ''}`} role="status"><span>{game.stage === 'complete' ? <Sparkles size={16}/> : <span className="quest-message-dot"/>}</span>{game.message}</div>}
          {paused && <div className="quest-pause-scrim"><div className="quest-pause-card"><span className="quest-modal-icon"><Pause size={22}/></span><span className="quest-eyebrow">TAKE A BREATHER</span><h2>Adventure paused</h2><p>Your supplies and progress are right where you left them.</p><button className="quest-primary-button" onClick={() => changePaused(false)}><Play size={16} fill="currentColor"/> Keep playing</button></div></div>}
          {game.complete && <div className="quest-win-scrim"><div className="quest-win-card" role="dialog" aria-modal="true" aria-labelledby="quest-win-title"><div className="quest-win-art"><span className="quest-win-rays"><Sparkles size={30}/></span><span className="quest-win-trophy"><Trophy size={42}/></span><span className="quest-win-check"><Check size={17}/></span></div><span className="quest-eyebrow">MISSION COMPLETE</span><h2 id="quest-win-title">{selectedMission === 'clean-hands' ? 'Clean hands, big win!' : selectedMission === 'rainbow-snack' ? 'Picnic packed, big win!' : 'Nia is getting better!'}</h2><p>{mission.celebration}</p><div className="quest-education"><b>Why it matters</b><span>{mission.lessonWhy}</span></div><div className="quest-reward-row"><span><Sparkles size={18}/><b>+150 XP</b><small>Experience earned</small></span><span><BadgeCheck size={20}/><b>{mission.title}</b><small>Mission badge</small></span></div>{selectedMission === 'clean-hands' && <div className="quest-unlocked"><span className="quest-unlocked-check"><Check size={14}/></span><span><b>Next mission unlocked</b><small>Rainbow Picnic Dash</small></span><ArrowRight size={17}/></div>}<button className="quest-primary-button" onClick={restart}><RotateCcw size={16}/> Play again</button><button className="quest-secondary-button" onClick={() => switchMission(selectedMission === 'clean-hands' ? 'rainbow-snack' : 'clean-hands')}>{selectedMission === 'clean-hands' ? 'Play Rainbow Picnic Dash' : 'Choose another mission'}</button><button className="quest-secondary-button" onClick={back}>Return to PeerCare</button></div></div>}
          {game.failed && <div className="quest-pause-scrim"><div className="quest-pause-card" role="dialog" aria-modal="true" aria-labelledby="quest-timeout-title"><span className="quest-modal-icon"><Clock size={22}/></span><span className="quest-eyebrow">TIME IS UP</span><h2 id="quest-timeout-title">Nia needs urgent help</h2><p>{mission.timeoutMessage}</p><div className="quest-education"><b>Medicine safety</b><span>A trusted grown-up follows Nia’s care plan and gives every medicine. Never guess a dose or take medicine on your own.</span></div><button className="quest-primary-button" onClick={restart}><RotateCcw size={16}/> Try the mission again</button><button className="quest-secondary-button" onClick={back}>Return to PeerCare</button></div></div>}
        </div>

        <div className="quest-controls-row">
          <div className="quest-control-hint"><span className="quest-control-key">W A S D</span><span className="quest-control-key">↑ ↓ ← →</span><small>Move around</small><span className="quest-control-divider"/><span className="quest-control-key">SHIFT</span><small>Run</small>{game.stage === 'collect' && <><span className="quest-control-divider"/><span className="quest-control-key">E</span><small>Use {mission.goalName}</small></>}</div>
          {(game.stage === 'wash' || game.stage === 'treat') && <div className={`quest-wash-hud ${game.stage === 'treat' ? 'quest-treatment-hud' : ''}`}><span className="quest-wash-step">{String(game.washStep + 1).padStart(2, '0')} <i>/ {String(mission.lesson.length).padStart(2, '0')}</i></span><span className="quest-wash-copy"><b>{washStep?.name || (game.stage === 'treat' ? 'Treatment complete!' : 'All clean!')}</b><small>{game.stage === 'treat' ? 'Stay close and press the arrow shown by Nia' : 'Press the matching arrow to continue'}</small></span></div>}
          <div className="quest-mobile-instructions" aria-live="polite">
            {game.started && game.stage === 'collect' && game.collected === mission.items.length && <button className="quest-mobile-goal" onClick={useGoal}><span className="quest-goal-key">E</span>{selectedMission === 'clean-hands' ? 'Start handwashing' : selectedMission === 'rainbow-snack' ? 'Build your picnic snack' : 'Start Nia’s care plan'}<ArrowRight size={16}/></button>}
            {game.started && game.stage === 'treat' && nearTreatmentTarget && washStep && <div className="quest-mobile-step-prompt"><span>PRESS <b>{directionArrow[washStep.direction]}</b></span><strong>{washStep.name}</strong><small>Stay close to Nia while you follow the care steps.</small></div>}
            {game.started && game.stage === 'treat' && !nearTreatmentTarget && <div className="quest-mobile-step-prompt">Run back to Nia’s bedside when the path is clear.</div>}
            {game.started && game.messageTime !== 0 && game.message && <div className={`quest-mobile-message ${game.stage === 'complete' ? 'message-success' : ''}`}>{game.message}</div>}
          </div>
          <div className="quest-mobile-pad" aria-label="Touch movement controls">
            <button className="pad-up" aria-label="Move up" onPointerDown={e => touchStart(e, 'up')} onPointerUp={e => touchEnd(e, 'up')} onPointerCancel={e => touchEnd(e, 'up')} onLostPointerCapture={e => touchEnd(e, 'up')}><ChevronUp size={24}/></button>
            <button className="pad-left" aria-label="Move left" onPointerDown={e => touchStart(e, 'left')} onPointerUp={e => touchEnd(e, 'left')} onPointerCancel={e => touchEnd(e, 'left')} onLostPointerCapture={e => touchEnd(e, 'left')}><ChevronLeft size={24}/></button>
            <span className="pad-center"><Sparkles size={14}/></span>
            <button className="pad-right" aria-label="Move right" onPointerDown={e => touchStart(e, 'right')} onPointerUp={e => touchEnd(e, 'right')} onPointerCancel={e => touchEnd(e, 'right')} onLostPointerCapture={e => touchEnd(e, 'right')}><ChevronRight size={24}/></button>
            <button className="pad-down" aria-label="Move down" onPointerDown={e => touchStart(e, 'down')} onPointerUp={e => touchEnd(e, 'down')} onPointerCancel={e => touchEnd(e, 'down')} onLostPointerCapture={e => touchEnd(e, 'down')}><ChevronDown size={24}/></button>
            <button className={`pad-run ${running ? 'is-running' : ''}`} aria-label="Run" onPointerDown={runTouchStart} onPointerUp={runTouchEnd} onPointerCancel={runTouchEnd} onLostPointerCapture={runTouchEnd}><span>➤</span></button>
          </div>
        </div>
      </section>

      <footer className="quest-help-row"><span><i className="quest-sink-pulse"/>Collect every item, then follow the glowing arrow to your goal.</span><span>For play and learning · Not medical advice</span></footer>
      {hospitalRunOpen && <HospitalRunMission onBack={closeHospitalRun} onComplete={completeHospitalRun}/>}
    </div>
  </section>
}
