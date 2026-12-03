# Capsule art

Renders Steam capsule images from existing game art:

- background: a world map rendered from its own tiles, centered on an explore node
- party and whirl: raw sprites from `gameassets/` (frame 0)
- title: Geist Pixel from `node_modules/@felfhenor/ui/assets/fonts/`, with an optional map node tile beside it
- icons: the shadow dragon sprite from `D:/gameassets/art/oryx_uf/uf_heroes/`

## Requirements

- `npx playwright install chromium`
- `npm run gamedata:build`, which creates `public/json`

## Usage

`npm run capsule -- <preset|all> [--seed N] [--no-title] [--hold]`

- `<preset>` renders one preset to `output/<preset>.png`. `all` renders every preset.
- `--seed N` overrides the preset's seed, which controls gear order and tilt. Output is `<preset>-seedN.png`.
- `--no-title` omits the title.
- `--hold` renders in a visible browser and keeps it open until Enter is pressed.

`npm run capsule:icons` renders `community-icon.jpg` (184x184) and `client-icon.ico` (16 to 256) from the dragon sprite.

## Steam Assets

Each Steam asset has a preset or file with its Steam name: `header-capsule`, `small-capsule`, `main-capsule`, `vertical-capsule`, `page-background`, `library-capsule`, `library-header-capsule`, `library-hero`, `library-logo`, `community-icon` and `client-icon`. The `gyro` presets are Larsia alternatives.

## Presets

Presets are in `presets.ts`.

- `map.focus`: the explore node at the center. `map.scale` must be large enough that the crop stays within the map.
- `whirl.gear`: equipment to use, selected by name, name fragment, level range or type.
- `whirl.rings`: each ring's `radius`, item count (`items`) and `tilt`. `tilt[0]` tips the ring toward the camera; `tilt[1]` rolls it sideways.
- `whirl.cameraTilt`: the camera's angle above the whirl.
- `whirl.tumble`: maximum rotation of an item off its ring, in degrees.
- `whirl.clearRadius`: radius around the focus node with no gear.
- `title.pixelSize`: screen pixels per Geist Pixel square.
- `title.icon`: a map node's tile drawn left of the title, cropped to its opaque pixels.
- `map`, `whirl` and `party` are optional. A preset without `map` has a transparent background.
- `trim` crops the output to its opaque pixels. The library logo uses it.
- `party.layout`: `line` places heroes along the bottom with monsters flanking them; `versus` places heroes on the left and monsters on the right.
