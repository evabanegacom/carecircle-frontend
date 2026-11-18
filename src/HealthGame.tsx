import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, RotateCw, Sparkles, X } from 'lucide-react'

const rounds = [
  { prompt: 'Antibiotics can cure a common cold.', answer: false, lesson: 'Common colds are caused by viruses. Antibiotics treat certain bacterial infections, not viruses.' },
  { prompt: 'You should not share prescription medicine, even with someone who has similar symptoms.', answer: true, lesson: 'A medicine that is right for one person can be unsafe for another. Prescriptions should only be used by the person they were given to.' },
  { prompt: 'If a health post has lots of likes, its advice is probably reliable.', answer: false, lesson: 'Popularity is not proof. Check the author, date, evidence, and whether trusted health sources agree.' },
  { prompt: 'Severe trouble breathing needs urgent medical help. Don’t wait for community replies.', answer: true, lesson: 'A peer community cannot assess emergencies. Seek urgent care when someone has severe or rapidly worsening symptoms.' },
  { prompt: 'If you feel better, it is always safe to stop a prescribed medicine early.', answer: false, lesson: 'Follow the instructions you were given. If you are unsure or having side effects, ask a qualified health professional before changing a medicine.' },
  { prompt: 'A private symptom diary can help you remember what to discuss at an appointment.', answer: true, lesson: 'Your own notes can help you describe changes and prepare questions. They do not replace a clinician’s assessment.' },
]

export default function HealthGame({ back }: { back: () => void }) {
  const [round, setRound] = useState(0)
  const [score, setScore] = useState(0)
  const [choice, setChoice] = useState<boolean | null>(null)
  const finished = round >= rounds.length
  const current = rounds[Math.min(round, rounds.length - 1)]

  function answer(value: boolean) {
    if (choice !== null) return
    setChoice(value)
    if (value === current.answer) setScore((total) => total + 1)
  }
  function next() {
    setRound((number) => number + 1)
    setChoice(null)
  }
  function restart() {
    setRound(0)
    setScore(0)
    setChoice(null)
  }

  return <section className="health-game-page">
    <button className="game-back" onClick={back}><ArrowLeft size={17}/> Back to HealthStories</button>
    <div className="game-shell">
      <div className="game-art-panel" aria-label="Illustration of a curious explorer on a health knowledge adventure">
        <div className="game-sun-orbit orbit-a"/><div className="game-sun-orbit orbit-b"/>
        <span className="game-art-kicker"><Sparkles size={14}/> THE GOOD-TO-KNOW CLUB</span>
        <svg className="game-illustration" viewBox="0 0 420 390" role="img" aria-labelledby="game-art-title">
          <title id="game-art-title">A cheerful explorer discovering health facts</title>
          <path d="M43 320c32-44 65-41 94-16 31-45 83-40 104-4 29-43 85-35 116 20v44H43z" fill="#9fd5be"/>
          <circle cx="328" cy="93" r="37" fill="#ffd27f"/>
          <path d="M87 273c-4-63 25-106 80-109 55-3 91 38 91 109v69H87z" fill="#e68162"/>
          <path d="M102 185c3-53 38-86 84-81 38 4 62 31 64 73-25-18-53-25-83-20-28 4-47 16-65 28z" fill="#244a41"/>
          <ellipse cx="174" cy="181" rx="72" ry="77" fill="#eab28e"/>
          <path d="M108 165c10-53 45-79 84-72 32 6 52 29 58 62-33-21-74-24-111-6z" fill="#244a41"/>
          <path d="M148 183h7m37 0h7" stroke="#244a41" strokeWidth="7" strokeLinecap="round"/>
          <path d="M161 215c9 11 22 13 34 2" fill="none" stroke="#a9574d" strokeWidth="5" strokeLinecap="round"/>
          <path d="M89 278c28 4 52 24 60 64m105-61c-20 7-35 28-40 62" fill="none" stroke="#f2c071" strokeWidth="14" strokeLinecap="round"/>
          <path d="m119 126-25-21m164 13 20-28" stroke="#eab28e" strokeWidth="15" strokeLinecap="round"/>
          <path d="m286 106 14-25 14 25z" fill="#fff2bd"/><path d="M300 83V60" stroke="#fff2bd" strokeWidth="5" strokeLinecap="round"/>
          <path d="m64 166 7 14 15 2-11 10 3 15-14-7-13 8 2-15-11-10 15-2z" fill="#fff2bd"/>
          <circle cx="347" cy="222" r="7" fill="#fff2bd"/><circle cx="311" cy="259" r="5" fill="#fff2bd"/>
          <rect x="151" y="267" width="55" height="67" rx="10" fill="#f7e8bf" transform="rotate(-8 151 267)"/><path d="m164 288 25-3m-23 15 22-3m-20 15 14-2" stroke="#397565" strokeWidth="4" strokeLinecap="round"/>
        </svg>
        <div className="game-art-caption"><b>Big health facts.</b><span>Tiny daily superpowers.</span></div>
        <span className="game-floating-badge badge-sparkle">✦</span><span className="game-floating-badge badge-heart">♥</span>
      </div>

      <div className="game-play-panel">
        <div className="game-title-row"><span className="game-eyebrow">A QUICK HEALTH-LITERACY QUEST</span><span className="game-score-pill">✦ {score} points</span></div>
        <h1>Fact <em>or</em> fib?</h1>
        <p className="game-intro">Trust your instincts, pick an answer, and take away one useful health fact. No account needed.</p>
        <div className="game-progress-head"><span>{finished ? 'QUEST COMPLETE' : `ROUND ${round + 1} OF ${rounds.length}`}</span><span>{finished ? `${score} / ${rounds.length}` : `${Math.round((round / rounds.length) * 100)}%`}</span></div>
        <div className="game-progress-track" aria-label={`${finished ? rounds.length : round} of ${rounds.length} rounds complete`}><span style={{ width: `${(Math.min(round, rounds.length) / rounds.length) * 100}%` }}/></div>

        {finished ? <div className="game-result" aria-live="polite">
          <div className="game-result-star">{score >= 5 ? '🏆' : score >= 3 ? '🌟' : '🌱'}</div>
          <span className="game-eyebrow">YOU MADE IT!</span>
          <h2>{score >= 5 ? 'Health fact champion!' : score >= 3 ? 'Curiosity looks good on you.' : 'Every good question is a win.'}</h2>
          <p>You got <b>{score} out of {rounds.length}</b>. Keep asking, checking trusted sources, and sharing what you learn.</p>
          <button className="game-primary-button" onClick={restart}><RotateCw size={17}/> Play again</button>
        </div> : <>
          <div className="game-question-card" key={round}>
            <span className="game-question-mark">?</span>
            <span className="game-card-label">QUICK CHECK</span>
            <h2>{current.prompt}</h2>
            {choice !== null && <div className={`game-feedback ${choice === current.answer ? 'is-correct' : 'is-learning'}`} aria-live="polite">
              <b>{choice === current.answer ? 'That’s right!' : 'Here’s the useful bit'}</b>
              <p>{current.lesson}</p>
            </div>}
          </div>
          {choice === null ? <div className="game-answers"><button className="answer-true" onClick={() => answer(true)}><Check size={18}/> Fact</button><button className="answer-false" onClick={() => answer(false)}><X size={18}/> Fib</button></div>
            : <button className="game-primary-button game-next" onClick={next}>{round === rounds.length - 1 ? 'See my result' : 'Next fact'} <ArrowRight size={17}/></button>}
        </>}
        <p className="game-footnote">For fun and learning only. This game is not medical advice.</p>
      </div>
    </div>
  </section>
}
