# Project Zero — Alpha 0.4

A Three.js browser game prototype with a movable player drone and timed energy-target rounds.

## Gameplay
- Start a 60-second round.
- Tap or click floating blue energy targets to score.
- Consecutive hits within 2.4 seconds build a combo multiplier (up to x5).
- The round ends when the timer reaches zero.
- Your best score is saved locally in the browser on that device.

## Controls
- Desktop: WASD or arrow keys to move.
- Mobile: use the on-screen directional pad.
- Rotate your phone horizontally for the wider landscape layout.

## Run locally
```bash
npm install
npm run dev
```

## Build for web hosting
```bash
npm run build
```
The production files are generated in `dist/`.
