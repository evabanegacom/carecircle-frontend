import { GAME_HEIGHT, GAME_WIDTH } from './scene'

const solidProps = [
  { x: 48, y: 267, w: 205, h: 190 }, // wooden hygiene cabinet
  { x: 815, y: 250, w: 110, h: 150 }, // potted plant beside the right wall
]

export function canOccupy(x: number, y: number, radius = 17) {
  if (x < 39 + radius || x > GAME_WIDTH - 39 - radius || y < 255 + radius || y > GAME_HEIGHT - 35 - radius) return false
  return !solidProps.some(box => x + radius > box.x && x - radius < box.x + box.w && y + radius > box.y && y - radius < box.y + box.h)
}
