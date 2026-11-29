import { GAME_HEIGHT, GAME_WIDTH } from './scene'

const FLOOR_BACK_EDGE = 205

/** Keep Kemi visible inside the room while leaving the whole floor open to explore. */
export function canOccupy(x: number, y: number, radius = 32) {
  return x >= radius && x <= GAME_WIDTH - radius && y >= FLOOR_BACK_EDGE && y <= GAME_HEIGHT - radius
}

/** Let the player explore the full room height while keeping the sprite visible. */
export function canPlayerOccupy(x: number, y: number, radius = 32) {
  return x >= radius && x <= GAME_WIDTH - radius && y >= radius && y <= GAME_HEIGHT - radius
}
