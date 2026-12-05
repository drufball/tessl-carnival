import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  NECK_RADIUS,
  RINGS_PER_ROUND,
  THROWER,
  WOBBLE,
  aimPoint,
  bottleAt,
  createState,
  step,
  toss,
  type RingTossState,
} from './game';

/** Throws a ring that lands exactly at (x, y), skipping the wobble. */
function landAt(state: RingTossState, x: number, y: number) {
  state.rings.push({ fromX: THROWER.x, fromY: THROWER.y, toX: x, toY: y, age: 0 });
}

describe('ring toss', () => {
  it('starts with a full set of rings, a grid of bottles and no score', () => {
    const state = createState();
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(15);
  });

  it('uses one ring per toss', () => {
    const state = createState();
    expect(toss(state, 400, 200)).toBe(true);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
    expect(state.rings).toHaveLength(1);
  });

  it('cannot toss once the rings run out', () => {
    const state = createState();
    state.ringsLeft = 0;
    expect(toss(state, 400, 200)).toBe(false);
    expect(state.rings).toHaveLength(0);
  });

  it('never throws backwards, even when aimed behind the thrower', () => {
    const state = createState();
    toss(state, 400, THROWER.y + 200);
    expect(state.rings[0].toY).toBeLessThan(THROWER.y);
  });

  it('keeps the aim within the wobble of the pointer', () => {
    const state = createState();
    for (let t = 0; t < 5; t += 0.37) {
      state.time = t;
      const aim = aimPoint(state, 400, 200);
      expect(Math.abs(aim.x - 400)).toBeLessThanOrEqual(WOBBLE);
      expect(Math.abs(aim.y - 200)).toBeLessThanOrEqual(WOBBLE);
    }
  });

  it('scores a ring that lands on a bottle neck once it comes down', () => {
    const state = createState();
    const bottle = state.bottles[0];
    landAt(state, bottle.x + 5, bottle.y - 5);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(0);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(bottle.points);
    expect(bottle.ringers).toBe(1);
    expect(state.rings).toHaveLength(0);
  });

  it('scores nothing for a ring that misses every neck', () => {
    const state = createState();
    landAt(state, 5, 5);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(0);
    expect(state.misses).toHaveLength(1);
  });

  it('only counts a ring within the neck radius', () => {
    const state = createState();
    const bottle = state.bottles[7];
    expect(bottleAt(state, bottle.x + NECK_RADIUS, bottle.y)).toBe(bottle);
    expect(bottleAt(state, bottle.x + NECK_RADIUS + 1, bottle.y)).toBeUndefined();
  });

  it('scores bottles further back higher', () => {
    const state = createState();
    const back = state.bottles.reduce((a, b) => (b.y < a.y ? b : a));
    const front = state.bottles.reduce((a, b) => (b.y > a.y ? b : a));
    expect(back.points).toBeGreaterThan(front.points);
  });

  it('keeps playing while a ring is still in the air', () => {
    const state = createState();
    state.ringsLeft = 0;
    landAt(state, 5, 5);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
  });

  it('ends the round when the rings run out and the last ring has landed', () => {
    const state = createState();
    state.ringsLeft = 0;
    landAt(state, 5, 5);
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
  });
});
