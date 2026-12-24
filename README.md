# Causeway

A browser racing game over floating roads, with a road editor. Static files, no build step.

Play it at https://vineet1987.github.io/causeway/

## Run locally

    python3 -m http.server 8000

Then open http://localhost:8000. Opening `index.html` directly stops the road checker, which runs in a web worker.

## Files

- `sim.js`: physics, fixed 120 Hz step, no DOM
- `levels.js`: road pieces and the 12 built-in roads, as text
- `solver.js`: web worker that searches for a way through a road
- `roads.js`: saving, loading and share codes for player-made roads
- `editor.js`: the road editor
- `vehicles.js`: the four shuttles, looks and sound only
- `art.js`, `game.js`: drawing, then input, sound and screens

Player-made roads and best times are kept in the browser's localStorage.
Player settings (shuttle, day or night) are kept there too.
Three.js r128 loads from cdnjs and the font from Google Fonts.
