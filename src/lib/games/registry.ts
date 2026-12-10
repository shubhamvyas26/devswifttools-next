/** The games on /games. One entry per game; its page is /games/<slug>. */
export type GameInfo = { slug: string; name: string; blurb: string; controls: string; how: string[] };

export const GAMES: GameInfo[] = [
  {
    slug: 'snake',
    name: 'Snake',
    blurb: 'Eat, grow, don’t bite yourself. It gets faster with every bite.',
    controls: 'Arrow keys or WASD. Swipe on a phone. P or Esc to pause.',
    how: [
      'Steer the snake to the food. Each bite adds a point and a square of tail.',
      'Hitting a wall or your own tail ends the game.',
      'The snake speeds up as it grows, so plan your turns early. Two quick presses both count.',
    ],
  },
  {
    slug: 'glide',
    name: 'Glide',
    blurb: 'Tap to rise and slip through the gaps. One touch and it’s over.',
    controls: 'Space, Up or a click/tap to rise. P or Esc to pause.',
    how: [
      'Gravity always pulls you down. Each tap gives a short lift.',
      'Fly through the gap in each pair of columns for a point.',
      'Touching a column or the ground ends the run. Small, steady taps beat big panicked ones.',
    ],
  },
  {
    slug: 'bricks',
    name: 'Bricks',
    blurb: 'Keep the ball in play and break the wall. Every wall you clear comes back faster.',
    controls: 'Mouse, touch or Left/Right arrows to move. Space or a click to launch. P or Esc to pause.',
    how: [
      'Move the paddle to keep the ball from falling. You have three balls.',
      'Where the ball hits the paddle sets its angle: the edges send it out wide.',
      'Higher rows are worth more. Clear the whole wall and a faster one is built.',
    ],
  },
  {
    slug: 'mines',
    name: 'Mines',
    blurb: 'Open every safe square without touching a mine. Logic, not luck.',
    controls: 'Click to open, right-click or long-press to flag. Arrow keys and Enter, F to flag.',
    how: [
      'Each number shows how many mines touch that square, diagonals included.',
      'Flag the squares you know are mines. Click a number whose mines are all flagged to open the rest around it.',
      'Your first square is always safe. Your score is your time, so lower is better.',
    ],
  },
];

export const gameBySlug = (slug: string) => GAMES.find((g) => g.slug === slug);
