/** The games on /arcade. One entry per game; its page is /arcade/<slug>. */
/** A how-to-play step: an icon name (see RULE_ICONS in GameFrame), a short title and the rule. */
export type Rule = [icon: string, title: string, text: string];
/** A control: what it does and the keys or gestures that do it. */
export type Key = [action: string, keys: string[]];
export type GameInfo = { slug: string; name: string; blurb: string; controls: string; how: Rule[]; keys?: Key[]; touch?: string; faqs?: [q: string, a: string][] };

export const GAMES: GameInfo[] = [
  {
    slug: 'snake',
    name: 'Snake',
    blurb: 'Eat, grow, don’t bite yourself. Each level comes back faster.',
    controls: 'Arrow keys or WASD. Swipe on a phone. P or Esc to pause.',
    how: [
      ['steer', 'Steer and grow', 'Steer the snake to the food. Each bite adds a point and a square of tail.'],
      ['level', 'Level up', 'Every 5 bites clears a level: the next one starts faster, with new walls to steer around, and each bite is worth the level number.'],
      ['fast', 'Quick turns', 'Plan your turns early. Two quick presses both count, so a sharp U-turn never drops.'],
      ['hazard', 'Hazards', 'Hitting a wall or your own tail ends the run. Your score carries on until then.'],
    ],
    keys: [['Move', ['↑ ↓ ← →', 'WASD']], ['Pause', ['P']]],
    touch: 'Swipe to steer',
  },
  {
    slug: 'glide',
    name: 'Glide',
    blurb: 'Tap to rise and slip through the gaps. One touch and it’s over.',
    controls: 'Space, Up or a click/tap to rise. P or Esc to pause.',
    how: [
      ['rise', 'Tap to rise', 'Gravity always pulls you down. Each tap gives a short lift.'],
      ['target', 'Thread the gaps', 'Fly through the gap in each pair of columns. Each gap is worth the level number.'],
      ['level', 'Level up', 'Every 10 gaps is a new level: the scroll speeds up, the gaps get tighter, and from level 3 they slide up and down.'],
      ['hazard', 'Hazards', 'Touching a column or the ground ends the run. Small, steady taps beat big panicked ones.'],
    ],
    keys: [['Rise', ['Space', '↑', 'Click']], ['Pause', ['P']]],
    touch: 'Tap to rise',
  },
  {
    slug: 'bricks',
    name: 'Bricks',
    blurb: 'Keep the ball in play and break the wall. Every wall you clear comes back tougher.',
    controls: 'Mouse, touch or Left/Right arrows to move. Space or a click to launch. P or Esc to pause.',
    how: [
      ['paddle', 'Keep it up', 'Move the paddle to keep the ball from falling. You have three balls.'],
      ['target', 'Aim with the paddle', 'Where the ball hits the paddle sets its angle: the edges send it out wide.'],
      ['level', 'Tougher walls', 'Higher rows are worth more. Clear the wall and a tougher one is built: new shapes, bricks that take two or three hits, a faster ball and a shorter paddle.'],
      ['life', 'Spare balls', 'Every third wall you clear gives you a spare ball, up to five.'],
    ],
    keys: [['Move', ['← →', 'Mouse']], ['Launch', ['Space', 'Click']], ['Pause', ['P']]],
    touch: 'Drag to move',
  },
  {
    slug: 'mines',
    name: 'Mines',
    blurb: 'Open every safe square without touching a mine. Logic, not luck.',
    controls: 'Click to open, right-click or long-press to flag. Arrow keys and Enter, F to flag.',
    how: [
      ['grid', 'Read the numbers', 'Each number shows how many mines touch that square, diagonals included.'],
      ['flag', 'Flag the mines', 'Flag the squares you know are mines. Click a number whose mines are all flagged to open the rest around it.'],
      ['level', 'Bigger boards', 'Each square you open scores the board number. A cleared board adds a bonus and brings a bigger board with more mines.'],
      ['hazard', 'One mine ends it', 'Your first square is always safe. The run ends at the first mine you open.'],
    ],
    keys: [['Open', ['Click', 'Enter']], ['Flag', ['Right-click', 'F']], ['Move', ['↑ ↓ ← →']]],
    touch: 'Long-press to flag',
  },
  {
    slug: 'spin-the-wheel',
    name: 'Spin the Wheel',
    blurb: 'Put names on a wheel and spin it for a random pick.',
    controls: 'Type names, one per line, then press Spin.',
    how: [
      ['list', 'Add names', 'Type or paste names, one per line. The wheel fills with them as you type.'],
      ['spin', 'Spin', 'Press Spin. The wheel turns, slows down and stops on a winner chosen at random.'],
      ['remove', 'Pick everyone once', 'Turn on Remove winner to take each winner off the list, so everyone is picked once. Good for picking who goes first, raffles and giveaways, or deciding where to eat.'],
    ],
    faqs: [
      ['Is it really random?', "Yes. The winner is chosen first with your browser's secure random numbers (crypto.getRandomValues), every name has the same chance, and the wheel is then turned to stop on that name."],
      ['Can I use the same name twice?', 'Yes. Each line is its own slice, so a name written twice has twice the chance.'],
      ['Does it work with reduced motion?', 'If your system asks for reduced motion, the wheel skips the spin and the celebration and shows the winner at once. The winner is also announced in text under the wheel.'],
      ['What about long names or many names?', 'Long names are shortened on the wheel only; the full name shows in the result. With very many names the slices get too thin to label, but the pick still works.'],
      ['I want teams instead.', 'Use the Team Generator, which splits a list of names into random teams.'],
      ['Is anything saved or sent?', 'No. The names stay in this browser tab and the pick happens on your device.'],
    ],
  },
];

export const gameBySlug = (slug: string) => GAMES.find((g) => g.slug === slug);
