import type { Collectible, Direction, Germ, QuestWorld } from './types'

export const GAME_WIDTH = 960
export const GAME_HEIGHT = 540
export type MissionId = 'clean-hands' | 'rainbow-snack' | 'relative-care'

type MissionItem = Pick<Collectible, 'id' | 'label' | 'x' | 'y' | 'phase'> & { asset: string }
type LessonStep = { name: string; direction: Direction; hint: string }
export type MissionDefinition = {
  id: MissionId; title: string; location: string; background: string; goalAsset: string
  goal: { x: number; y: number }; objective: string; goalName: string; hazardName: string; opening: string
  start: string; ready: string; firstFind: string; items: MissionItem[]; germs: Germ[]; lesson: LessonStep[]
  lessonIntro: string; celebration: string; lessonWhy: string
  finalStage?: 'wash' | 'treat'; collectTimeLimit?: number; timeoutMessage?: string; interactionRadius?: number
}

const handwashLesson: LessonStep[] = [
  { name: 'Wet hands', direction: 'up', hint: 'Move up to wet your hands with clean running water.' },
  { name: 'Apply soap', direction: 'down', hint: 'Move down to use soap.' },
  { name: 'Rub palms', direction: 'left', hint: 'Move left to rub your palms together.' },
  { name: 'Between fingers', direction: 'right', hint: 'Move right to clean between your fingers.' },
  { name: 'Fingertips & thumbs', direction: 'up', hint: 'Move up to clean your fingertips and thumbs.' },
  { name: 'Rinse', direction: 'down', hint: 'Move down to rinse under clean running water.' },
  { name: 'Dry hands', direction: 'left', hint: 'Move left to dry with a clean towel.' },
]
const snackLesson: LessonStep[] = [
  { name: 'Wash the fruit', direction: 'up', hint: 'Move up to rinse your fruit with clean water.' },
  { name: 'Choose a bowl', direction: 'right', hint: 'Move right to set out a clean bowl.' },
  { name: 'Add the berries', direction: 'left', hint: 'Move left to add the berries.' },
  { name: 'Slice the banana', direction: 'down', hint: 'Move down to slice the banana safely with an adult.' },
  { name: 'Add crunchy oats', direction: 'up', hint: 'Move up to sprinkle on oats.' },
  { name: 'Top with yogurt', direction: 'right', hint: 'Move right to add a spoonful of yogurt.' },
  { name: 'Rainbow plate ready', direction: 'left', hint: 'Move left to finish your colorful snack.' },
]

export const MISSIONS: Record<MissionId, MissionDefinition> = {
  'clean-hands': {
    id: 'clean-hands', title: 'Clean Hands Challenge', location: 'BATHROOM', background: 'bathroom.svg', goalAsset: 'sink.svg',
    goal: { x: 812, y: 410 }, objective: 'Collect five hygiene supplies and reach the sink.', goalName: 'sink', hazardName: 'purple germs',
    opening: 'The bathroom germs are back! Help Kemi find five things for her clean hands kit. Stay on the move and dodge the purple germs.',
    start: 'Let’s find that kit! Use the arrows or WASD to move. Hold Shift to run.', ready: 'Kit complete! Follow the glowing arrow to the sink. Press E when Kemi is beside it.',
    firstFind: 'Nice find! Keep searching the bathroom for the rest of the kit.',
    items: [
      { id: 'soap', label: 'Soap bar', asset: 'soap-bar.png', x: 610, y: 278, phase: .3 },
      { id: 'towel', label: 'Clean towel', asset: 'folded-towel.png', x: 510, y: 444, phase: 1.3 },
      { id: 'brush', label: 'Rose soap', asset: 'soap-bar-pink.png', x: 294, y: 420, phase: 2.1 },
      { id: 'wash', label: 'Hand wash', asset: 'handwash-bottle.png', x: 558, y: 350, phase: 2.8 },
      { id: 'sanitizer', label: 'Hygiene bottle', asset: 'hygiene-bottle.png', x: 325, y: 276, phase: 3.5 },
    ],
    germs: [{ x: 218, y: 315, speed: 72, phase: .4, patrolX: 224, patrolY: 310 }, { x: 742, y: 330, speed: 66, phase: 2.4, patrolX: 736, patrolY: 346 }, { x: 430, y: 466, speed: 60, phase: 4.3, patrolX: 424, patrolY: 460 }],
    lesson: handwashLesson, lessonIntro: 'Press the matching arrow to do each handwashing step.', celebration: 'Beautifully done! Clean hands help keep germs away.',
    lessonWhy: 'Soap and clean running water help remove germs. Rub every part of your hands, rinse well, then dry with a clean towel.',
  },
  'rainbow-snack': {
    id: 'rainbow-snack', title: 'Rainbow Picnic Dash', location: 'SUNNY GARDEN', background: 'sunny-garden.svg', goalAsset: 'picnic-table.svg',
    goal: { x: 812, y: 412 }, objective: 'Gather five fresh ingredients and build a colorful snack.', goalName: 'picnic table', hazardName: 'crumb gremlins',
    opening: 'Pack a colorful picnic! Collect five fresh ingredients in the sunny garden, dodge the crumb gremlins, then prepare the snack at the picnic table.',
    start: 'Picnic time! Run around the garden and collect all five ingredients.', ready: 'All five ingredients found! Head to the glowing picnic table and press E to build your snack.',
    firstFind: 'Great pick! Find the rest of the rainbow ingredients.',
    items: [
      { id: 'apple', label: 'Red apple', asset: 'fruit-apple.svg', x: 602, y: 276, phase: .3 },
      { id: 'berry', label: 'Blueberries', asset: 'fruit-berries.svg', x: 492, y: 444, phase: 1.3 },
      { id: 'banana', label: 'Banana', asset: 'fruit-banana.svg', x: 294, y: 420, phase: 2.1 },
      { id: 'carrot', label: 'Carrot sticks', asset: 'fruit-carrot.svg', x: 558, y: 350, phase: 2.8 },
      { id: 'orange', label: 'Orange', asset: 'fruit-orange.svg', x: 325, y: 276, phase: 3.5 },
    ],
    germs: [{ x: 218, y: 315, speed: 68, phase: .4, patrolX: 224, patrolY: 310 }, { x: 742, y: 330, speed: 62, phase: 2.4, patrolX: 736, patrolY: 346 }, { x: 430, y: 466, speed: 56, phase: 4.3, patrolX: 424, patrolY: 460 }],
    lesson: snackLesson, lessonIntro: 'Press the matching arrow to add each part of your snack.', celebration: 'Your rainbow picnic snack is ready! A mix of colorful foods makes snack time fun.',
    lessonWhy: 'Fruit and vegetables come in many colors and flavors. Enjoy a variety of foods, and ask a grown-up to help with washing and slicing.',
  },
  'relative-care': {
    id: 'relative-care', title: 'Nia Needs a Helping Hand', location: 'FAMILY BEDROOM', background: 'family-bedroom.svg', goalAsset: 'patient-bed.svg',
    goal: { x: 800, y: 390 }, objective: 'Find Nia’s five sealed care-kit packs before the timer runs out.', goalName: 'Nia’s bedside', hazardName: 'germ sprites',
    opening: 'Kemi’s cousin Nia is feeling unwell. Nia’s clinician and trusted grown-up have prepared a care plan. Help Kemi bring the sealed, labeled care kit to the bedside. A grown-up checks every medicine and gives it exactly as directed.',
    start: 'The care team is ready. Find all five labeled care packs and stay clear of the germ sprites!',
    ready: 'Care kit collected! Take it to Nia’s bedside. Follow the arrow and press E when Kemi is close.',
    firstFind: 'Care pack secured! Keep moving and find the rest before time runs out.',
    items: [
      { id: 'care-bottle', label: 'Sealed care pack A', asset: 'care-bottle.svg', x: 618, y: 270, phase: .3 },
      { id: 'care-blister', label: 'Sealed care pack B', asset: 'care-blister.svg', x: 510, y: 446, phase: 1.3 },
      { id: 'care-liquid', label: 'Sealed care pack C', asset: 'care-liquid.svg', x: 278, y: 415, phase: 2.1 },
      { id: 'care-patch', label: 'Sealed care pack D', asset: 'care-patch.svg', x: 570, y: 348, phase: 2.8 },
      { id: 'care-inhaler', label: 'Sealed care pack E', asset: 'care-inhaler.svg', x: 332, y: 274, phase: 3.5 },
    ],
    germs: [{ x: 202, y: 302, speed: 80, phase: .4, patrolX: 216, patrolY: 310 }, { x: 700, y: 322, speed: 75, phase: 2.4, patrolX: 716, patrolY: 350 }, { x: 432, y: 470, speed: 70, phase: 4.3, patrolX: 424, patrolY: 458 }],
    lesson: [
      { name: 'Care pack A · grown-up checks the label', direction: 'up', hint: 'The trusted grown-up checks that pack A matches Nia’s care plan.' },
      { name: 'Care pack B · confirm together', direction: 'right', hint: 'Read the label together. Never guess or share someone else’s medicine.' },
      { name: 'Care pack C · adult checks the amount', direction: 'down', hint: 'The grown-up follows the clinician’s instructions and uses the right measuring tool.' },
      { name: 'Care pack D · give as directed', direction: 'left', hint: 'Kemi helps the trusted grown-up give only the prescribed treatment.' },
      { name: 'Care pack E · put medicines away safely', direction: 'up', hint: 'The grown-up locks the medicines away, then stays with Nia.' },
    ],
    lessonIntro: 'Stay beside Nia. When the arrow prompt appears, press that direction to help with the next care-plan step. The germ sprites keep moving, so dodge them and come back.',
    celebration: 'Nia’s care plan is complete. The grown-up stays with her while she rests, and the germ sprites fade away!',
    lessonWhy: 'Medicines should only be given to the person they were prescribed for and exactly as the label or clinician directs. A trusted grown-up checks and gives every medicine. Keep medicines safely locked away.',
    finalStage: 'treat', collectTimeLimit: 75, timeoutMessage: 'Nia needs urgent help from her trusted grown-up and care team. Try again to bring her care kit in time.', interactionRadius: 96,
  },
}

export const SINK = MISSIONS['clean-hands'].goal
export const PLAYER_START = { x: 450, y: 395 }
export function getMission(id: MissionId) { return MISSIONS[id] }

export function createWorld(missionId: MissionId = 'clean-hands'): QuestWorld {
  const mission = getMission(missionId)
  const items: Collectible[] = mission.items.map(({ id, label, x, y, phase }) => ({ id, label, x, y, phase, collected: false }))
  return {
    missionId,
    started: false,
    player: { ...PLAYER_START, direction: 'right', walkTime: 0, invulnerable: 0, damageFlash: 0, collectFlash: 0 },
    keys: new Set(), running: false, germs: mission.germs.map(germ => ({ ...germ })), items, particles: [], score: 0, health: 3,
    stage: 'collect', washStep: 0,
    message: mission.objective, messageTime: 5,
    elapsed: 0, victoryTime: 0, timeRemaining: mission.collectTimeLimit ?? null,
  }
}
