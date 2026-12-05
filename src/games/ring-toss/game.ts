import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 10;
/** Seconds a ring spends in the air. */
export const FLIGHT_TIME = 0.6;
/** How close to a bottle neck, in pixels, a ring must land to score. */
export const NECK_RADIUS = 14;
/** How far, in pixels, the shaky aim drifts from the pointer. */
export const WOBBLE = 18;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 40 } as const;
const COLUMNS = 5;
/** Back row first: bottles further back score more. */
const ROWS = [
  { y: 120, points: 30 },
  { y: 190, points: 20 },
  { y: 260, points: 10 },
];

export interface Bottle {
  x: number;
  /** Where the bottle's neck is, which is where a ring has to land. */
  y: number;
  points: number;
  ringers: number;
}

export interface Ring {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Seconds since the ring was thrown. */
  age: number;
}

export interface Miss {
  x: number;
  y: number;
  age: number;
}

export interface RingTossState {
  bottles: Bottle[];
  rings: Ring[];
  misses: Miss[];
  ringsLeft: number;
  score: number;
  /** Seconds since the round started; drives the aim's wobble. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const spacing = WIDTH / (COLUMNS + 1);
  const bottles = ROWS.flatMap((row) =>
    Array.from({ length: COLUMNS }, (_, i) => ({
      x: spacing * (i + 1),
      y: row.y,
      points: row.points,
      ringers: 0,
    })),
  );
  return {
    bottles,
    rings: [],
    misses: [],
    ringsLeft: RINGS_PER_ROUND,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

/** Where a ring aimed at the pointer would land right now: the hand is never quite steady. */
export function aimPoint(state: RingTossState, pointerX: number, pointerY: number) {
  return {
    x: pointerX + Math.sin(state.time * 3.1) * WOBBLE,
    y: pointerY + Math.cos(state.time * 2.3) * WOBBLE * 0.6,
  };
}

/** The bottle whose neck a ring landing at (x, y) goes over, if any. */
export function bottleAt(state: RingTossState, x: number, y: number): Bottle | undefined {
  return state.bottles.find((b) => Math.hypot(b.x - x, b.y - y) <= NECK_RADIUS);
}

/** Throws one ring towards the pointer. Returns false if nothing was thrown. */
export function toss(state: RingTossState, pointerX: number, pointerY: number): boolean {
  if (state.phase !== 'playing' || state.ringsLeft === 0) return false;
  const target = aimPoint(state, pointerX, pointerY);
  state.rings.push({
    fromX: THROWER.x,
    fromY: THROWER.y,
    toX: target.x,
    // Rings only fly forwards, towards the bottles.
    toY: Math.min(target.y, THROWER.y - 1),
    age: 0,
  });
  state.ringsLeft -= 1;
  return true;
}

/** Where a ring in flight is, with a little lift for the arc. */
export function ringPosition(ring: Ring) {
  const t = Math.min(ring.age / FLIGHT_TIME, 1);
  return {
    x: ring.fromX + (ring.toX - ring.fromX) * t,
    y: ring.fromY + (ring.toY - ring.fromY) * t - Math.sin(t * Math.PI) * 60,
    t,
  };
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  state.time += dt;

  for (const miss of state.misses) miss.age += dt;
  state.misses = state.misses.filter((m) => m.age < 0.6);

  const flying: Ring[] = [];
  for (const ring of state.rings) {
    ring.age += dt;
    if (ring.age < FLIGHT_TIME) {
      flying.push(ring);
      continue;
    }
    const bottle = bottleAt(state, ring.toX, ring.toY);
    if (bottle) {
      bottle.ringers += 1;
      state.score += bottle.points;
    } else {
      state.misses.push({ x: ring.toX, y: ring.toY, age: 0 });
    }
  }
  state.rings = flying;

  if (state.ringsLeft === 0 && state.rings.length === 0) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y, 16 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(
  ctx: CanvasRenderingContext2D,
  state: RingTossState,
  pointer: { x: number; y: number },
) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // Shelves under each row of bottles.
  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(40, row.y + 40, WIDTH - 80, 6);
  }

  for (const bottle of state.bottles) {
    ctx.fillStyle = colors.water;
    ctx.fillRect(bottle.x - 12, bottle.y + 14, 24, 26);
    ctx.fillRect(bottle.x - 4, bottle.y - 4, 8, 20);
    ctx.fillStyle = colors.muted;
    ctx.fillRect(bottle.x - 5, bottle.y - 8, 10, 5);

    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 3;
    for (let i = 0; i < bottle.ringers; i++) drawRing(ctx, bottle.x, bottle.y + 6 + i * 4, 0.7);
  }

  ctx.fillStyle = colors.muted;
  ctx.font = canvasFont('small');
  ctx.textAlign = 'right';
  for (const row of ROWS) ctx.fillText(`${row.points}`, WIDTH - 12, row.y + 30);

  ctx.strokeStyle = colors.danger;
  ctx.lineWidth = 3;
  for (const miss of state.misses) {
    ctx.globalAlpha = 1 - miss.age / 0.6;
    drawRing(ctx, miss.x, miss.y);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 4;
  for (const ring of state.rings) {
    const { x, y, t } = ringPosition(ring);
    drawRing(ctx, x, y, 1.4 - t * 0.6);
  }

  // The shaky aim: where a ring thrown now would land.
  if (state.phase === 'playing') {
    const aim = aimPoint(state, pointer.x, pointer.y);
    ctx.strokeStyle = colors.text;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, NECK_RADIUS, 0, Math.PI * 2);
    ctx.moveTo(aim.x - NECK_RADIUS - 6, aim.y);
    ctx.lineTo(aim.x + NECK_RADIUS + 6, aim.y);
    ctx.moveTo(aim.x, aim.y - NECK_RADIUS - 6);
    ctx.lineTo(aim.x, aim.y + NECK_RADIUS + 6);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.ringsLeft}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description:
    'Land rings on the bottle necks before you run out. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const pointer = { x: WIDTH / 2, y: ROWS[1].y };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(pointer, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(pointer, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        toss(state, pointer.x, pointer.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, pointer);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
