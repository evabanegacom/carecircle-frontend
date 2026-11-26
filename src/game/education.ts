import type { Direction } from './types'

export const HANDWASH_LESSON: { name: string; direction: Direction; hint: string }[] = [
  { name: 'Wet hands', direction: 'up', hint: 'Move ↑ to wet your hands with clean running water.' },
  { name: 'Apply soap', direction: 'down', hint: 'Move ↓ to use soap.' },
  { name: 'Rub palms', direction: 'left', hint: 'Move ← to rub your palms together.' },
  { name: 'Between fingers', direction: 'right', hint: 'Move → to clean between your fingers.' },
  { name: 'Fingertips & thumbs', direction: 'up', hint: 'Move ↑ to clean your fingertips and thumbs.' },
  { name: 'Rinse', direction: 'down', hint: 'Move ↓ to rinse under clean running water.' },
  { name: 'Dry with a clean towel', direction: 'left', hint: 'Move ← to dry your hands with a clean towel.' },
]

export const HANDWASH_EXPLANATION = 'Soap and clean running water help remove germs. Rub every part of your hands, rinse well, then dry with a clean towel.'

export const QUEST_SCRIPT = {
  opening: 'The bathroom germs are back! Help Kemi find five things for her clean hands kit. Stay on the move and dodge the purple germs.',
  start: 'Let’s find that kit! Use the arrows or WASD to move. Hold Shift to run.',
  kitReady: 'Kit complete! Follow the glowing arrow to the sink. Press E when Kemi is beside it.',
  firstSupply: 'Nice find! Keep searching the bathroom for the rest of the kit.',
  germHit: 'That germ caught up! Keep moving and watch your hearts.',
  checkpoint: 'Let’s try that again. Your collected supplies are safe; head back into the room.',
} as const
