import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { ArrowLeft, ArrowRight, BadgeCheck, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Heart, Pause, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react'
import { QUEST_ITEM_ASSETS } from './game/assets'
import { HANDWASH_EXPLANATION, HANDWASH_LESSON, QUEST_SCRIPT } from './game/education'
import type { Direction, QuestSnapshot, QuestWorld } from './game/types'
import { interactWithSink, pressDirection } from './game/mission'
import { createWorld } from './game/scene'
import { snapshot } from './game/world'
import { createQuestPhaserGame, type PhaserQuestScene } from './game/PhaserQuestScene'
import './healthQuest.css'

const ITEM_IDS = ['soap', 'towel', 'brush', 'wash', 'sanitizer'] as const
type Progress = { xp: number; cleanHandsBadge: boolean; nextMissionUnlocked: boolean }
const PROGRESS_KEY = 'peercare-health-quest-progress-v1'

function readProgress(): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null')
    return { xp: Math.max(0, Number(saved?.xp) || 0), cleanHandsBadge: Boolean(saved?.cleanHandsBadge), nextMissionUnlocked: Boolean(saved?.nextMissionUnlocked) }
  } catch { return { xp: 0, cleanHandsBadge: false, nextMissionUnlocked: false } }
}

export default function HealthQuest({ back }: { back: () => void }) {
  const gameMountRef = useRef<HTMLDivElement>(null)
  const phaserSceneRef = useRef<PhaserQuestScene | null>(null)
  const worldRef = useRef<QuestWorld>(createWorld())
  const touchDirectionsRef = useRef(new Map<number, Direction>())
  const pausedRef = useRef(false)
  const rewardAppliedRef = useRef(false)
  const [game, setGame] = useState<QuestSnapshot>(snapshot(worldRef.current))
  const [paused, setPaused] = useState(false)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<Progress>(readProgress)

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
    const phaserGame = createQuestPhaserGame(parent, worldRef, pausedRef, world => setGame(snapshot(world)), scene => { phaserSceneRef.current = scene })
    return () => { phaserSceneRef.current = null; phaserGame.destroy(true) }
  }, [])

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
        const updated = { xp: current.xp + 150, cleanHandsBadge: true, nextMissionUnlocked: true }
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(updated))
        return updated
      })
    }
  }, [game.complete])

  const sendDirection = useCallback((direction: Direction) => {
    if (pausedRef.current) return
    const world = worldRef.current
    if (world.stage === 'wash') pressDirection(world, direction)
    else world.keys.add(direction)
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
      else interactWithSink(worldRef.current)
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

  const restart = () => {
    worldRef.current = createWorld()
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
      worldRef.current.message = QUEST_SCRIPT.start
      worldRef.current.messageTime = 4
      setGame(snapshot(worldRef.current))
    }
  }

  const washStep = HANDWASH_LESSON[game.washStep]
  const collected = new Set(worldRef.current.items.filter(item => item.collected).map(item => item.id))

  return <section className="quest-page" aria-label="PeerCare Health Quest">
    <div className="quest-page-inner">
      <div className="quest-nav-row">
        <button className="quest-back" onClick={back}><ArrowLeft size={17}/> Back to PeerCare</button>
        <div className="quest-player-progress"><Sparkles size={15}/><span>{progress.xp} XP</span>{progress.cleanHandsBadge && <span className="quest-badge-mini"><BadgeCheck size={15}/> Clean Hands</span>}</div>
      </div>

      <section className="quest-intro-row">
        <div className="quest-brand-mark" aria-hidden="true"><img src="/game-assets/quest-logo.svg" alt=""/></div>
        <div className="quest-title-copy"><span className="quest-eyebrow">PEERCARE HEALTH QUEST</span><h1>Clean Hands Challenge</h1><p>Help Kemi gather her hygiene kit and learn the steps to clean hands.</p></div>
        <div className="quest-level-pill"><span className="quest-level-dot"/> LEVEL 1 <b>·</b> BATHROOM</div>
      </section>

      <div className="quest-objective"><span className="quest-objective-icon"><Sparkles size={17}/></span><span><b>YOUR MISSION</b><small>Collect five hygiene supplies and reach the sink.</small></span><span className="quest-counter">{game.collected}<i>/</i>5 <small>SUPPLIES</small></span></div>

      <section className="quest-game-card" aria-label="Playable bathroom adventure">
        <div className="quest-canvas-wrap">
          <div className="quest-game-hud">
          <div className="quest-hud-title"><span className="quest-hud-mark"><img src="/game-assets/quest-logo.svg" alt=""/></span><span><b>PeerCare Health Quest</b><small>Clean Hands Challenge</small></span></div>
          <div className="quest-hud-collected" aria-label={`${game.collected} of 5 supplies collected`}>
            {ITEM_IDS.map(id => <span className={`quest-item-chip ${collected.has(id) ? 'is-collected' : ''}`} key={id} title={{ soap: 'Soap', towel: 'Clean towel', brush: 'Rose soap', wash: 'Hand wash', sanitizer: 'Hygiene bottle' }[id]}><img src={`/game-assets/${QUEST_ITEM_ASSETS[id]}`} alt=""/>{collected.has(id) && <i><Check size={10}/></i>}</span>)}
          </div>
          <div className="quest-hud-stats"><span className="quest-hearts" aria-label={`${game.health} hearts remaining`}>{[0, 1, 2].map(index => <Heart key={index} size={17} fill={index < game.health ? 'currentColor' : 'none'} className={index < game.health ? 'heart-active' : 'heart-empty'}/>)}</span><span className="quest-score"><Sparkles size={14}/>{game.score}</span><button className="quest-pause-button" onClick={() => changePaused(!paused)} aria-label={paused ? 'Resume game' : 'Pause game'}>{paused ? <Play size={16} fill="currentColor"/> : <Pause size={16} fill="currentColor"/>}</button></div>
          </div>
          <div ref={gameMountRef} className="quest-canvas quest-phaser-root" role="img" aria-label="Kemi moves through an animated bathroom. Use the arrow keys or WASD to move, Shift to run, and E near the sink to begin handwashing." />
          {!game.started && <div className="quest-intro-scrim"><div className="quest-intro-card" role="dialog" aria-modal="true" aria-labelledby="quest-intro-title"><img className="quest-intro-kemi" src="/game-assets/girl-run.png" alt="Kemi, ready to run"/><span className="quest-eyebrow">KEMI NEEDS YOUR HELP</span><h2 id="quest-intro-title">The germs are back!</h2><p>{QUEST_SCRIPT.opening}</p><ol><li><b>Find five supplies</b><span>Fill Kemi’s hygiene kit.</span></li><li><b>Dodge the purple germs</b><span>Keep all three hearts.</span></li><li><b>Follow the arrow to the sink</b><span>Press E, then finish seven wash steps.</span></li></ol><button className="quest-primary-button" onClick={startMission}><Play size={16} fill="currentColor"/> Start the mission</button></div></div>}
          <div className="quest-mobile-pad" aria-label="Touch movement controls">
            <button className="pad-up" aria-label="Move up" onPointerDown={e => touchStart(e, 'up')} onPointerUp={e => touchEnd(e, 'up')} onPointerCancel={e => touchEnd(e, 'up')}><ChevronUp size={24}/></button>
            <button className="pad-left" aria-label="Move left" onPointerDown={e => touchStart(e, 'left')} onPointerUp={e => touchEnd(e, 'left')} onPointerCancel={e => touchEnd(e, 'left')}><ChevronLeft size={24}/></button>
            <span className="pad-center"><Sparkles size={14}/></span>
            <button className="pad-right" aria-label="Move right" onPointerDown={e => touchStart(e, 'right')} onPointerUp={e => touchEnd(e, 'right')} onPointerCancel={e => touchEnd(e, 'right')}><ChevronRight size={24}/></button>
            <button className="pad-down" aria-label="Move down" onPointerDown={e => touchStart(e, 'down')} onPointerUp={e => touchEnd(e, 'down')} onPointerCancel={e => touchEnd(e, 'down')}><ChevronDown size={24}/></button>
            <button className={`pad-run ${running ? 'is-running' : ''}`} aria-label={running ? 'Stop running' : 'Run'} onPointerDown={e => { e.preventDefault(); setRunning(true) }} onPointerUp={e => { e.preventDefault(); setRunning(false) }} onPointerCancel={() => setRunning(false)}><span>➤</span></button>
          </div>
          {game.stage === 'collect' && game.collected === 5 && <button className="quest-mobile-interact" onClick={() => interactWithSink(worldRef.current)}>Start handwashing <ArrowRight size={16}/></button>}
          {game.started && game.messageTime !== 0 && game.message && <div className={`quest-world-message ${game.stage === 'complete' ? 'message-success' : ''}`} role="status"><span>{game.stage === 'complete' ? <Sparkles size={16}/> : <span className="quest-message-dot"/>}</span>{game.message}</div>}
          {paused && <div className="quest-pause-scrim"><div className="quest-pause-card"><span className="quest-modal-icon"><Pause size={22}/></span><span className="quest-eyebrow">TAKE A BREATHER</span><h2>Adventure paused</h2><p>Your supplies and progress are right where you left them.</p><button className="quest-primary-button" onClick={() => changePaused(false)}><Play size={16} fill="currentColor"/> Keep playing</button></div></div>}
          {game.complete && <div className="quest-win-scrim"><div className="quest-win-card" role="dialog" aria-modal="true" aria-labelledby="quest-win-title"><div className="quest-win-art"><span className="quest-win-rays"><Sparkles size={30}/></span><span className="quest-win-trophy"><Trophy size={42}/></span><span className="quest-win-check"><Check size={17}/></span></div><span className="quest-eyebrow">MISSION COMPLETE</span><h2 id="quest-win-title">Clean hands, big win!</h2><p>You gathered your kit and finished every handwashing step. That’s a brilliant healthy habit.</p><div className="quest-education"><b>Why it matters</b><span>{HANDWASH_EXPLANATION}</span></div><div className="quest-reward-row"><span><Sparkles size={18}/><b>+150 XP</b><small>Experience earned</small></span><span><BadgeCheck size={20}/><b>Clean Hands</b><small>Badge awarded</small></span></div><div className="quest-unlocked"><span className="quest-unlocked-check"><Check size={14}/></span><span><b>Next mission unlocked</b><small>Healthy Habits Trail</small></span><ArrowRight size={17}/></div><button className="quest-primary-button" onClick={restart}><RotateCcw size={16}/> Play again</button><button className="quest-secondary-button" onClick={back}>Return to PeerCare</button></div></div>}
        </div>

        <div className="quest-controls-row">
          <div className="quest-control-hint"><span className="quest-control-key">W A S D</span><span className="quest-control-key">↑ ↓ ← →</span><small>Move around</small><span className="quest-control-divider"/><span className="quest-control-key">SHIFT</span><small>Run</small>{game.stage === 'collect' && <><span className="quest-control-divider"/><span className="quest-control-key">E</span><small>Use sink</small></>}</div>
          {game.stage === 'wash' && <div className="quest-wash-hud"><span className="quest-wash-step">{String(game.washStep + 1).padStart(2, '0')} <i>/ 07</i></span><span className="quest-wash-copy"><b>{washStep?.name || 'All clean!'}</b><small>Press the matching arrow to continue</small></span></div>}
        </div>
      </section>

      <footer className="quest-help-row"><span><i className="quest-sink-pulse"/>The sink glows when you’re ready for your handwashing mission.</span><span>For play and learning · Not medical advice</span></footer>
    </div>
  </section>
}
