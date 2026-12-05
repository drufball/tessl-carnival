# Ring Toss

Land rings on the necks of the bottles at the back of the booth before you run out.

## How to play

- Move the mouse to aim. The crosshair shows where a ring thrown now would land,
  and it wobbles a little around the pointer, so time your throw.
- Click to throw a ring. You have 10 rings, thrown one at a time.
- A ring scores if it lands within 14 px of a bottle neck. A bottle can take more than one ring.
- The round ends when you are out of rings and the last ring has landed.
- Click again on the game over screen to play another round.

## Scoring

There are three rows of five bottles. Bottles further back score more:

| Row    | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `toss`, `step`, `aimPoint`, `bottleAt`) and
  the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
