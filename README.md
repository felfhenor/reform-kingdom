# re:Form Kingdom

## Setup

1. `npm install`
1. `npm run setup`

## Development

1. ` npm start`

## Tools Used

- [Angular](https://angular.io/) (for the frontend framework)
- [ngxstension](https://ngxtension.netlify.app/) (for extending angular in impactful ways)
- [ng-event-plugins](https://github.com/taiga-family/ng-event-plugins) (for extending angular event handling)
- [TailwindCSS](https://tailwindcss.com/docs) (for styling)
- [DaisyUI](https://daisyui.com/components/) (for the UI components)
- [Helipopper](https://ngneat.github.io/helipopper/) (for tooltips)
- [ngx-toastr](https://ngx-toastr.vercel.app/) (for notifications)
- [SweetAlert2](https://github.com/sweetalert2/ngx-sweetalert2) (for alerts)

## Assets

- SpellBook Megapack - global effect icons
- Admurins Items Mega Pack - item icons
- Oryx Ultimate Fantasy - sprite sheets for characters, enemies, and overworld sprites
- Minifantasy - Maps - overworld sprites
- 16x16 Puny World Tileset - overworld sprites
- CraftPix - manual combat background images
- Kenney Input Prompts - controller button glyphs
- UI & Menu Sound FX Pack - SFX
- Fantasy Game UI Sounds - SFX
- RPG Music Pack The Complete Collection II - SFX
- Fantasy Ambience Complete Collection - BGM
- Ambient Music Pack Vol. 1 and Vol 2. - BGM

## Useful Scripts

### Hero Stat Analysis

```
npm run analyze:herostats <lvl> <class1,class2,class3...>
```

This will run a check on hero job stats. It will show you their stats at a level, as well as their base damage output at a level for each skill they have at that level.

### Monster Stat Analysis

```
npm run analyze:monsterstats <lvl> <monster1,monster2,monster3...>
```

This will run a check on monster stats. It will show you their stats at a level.

### Material Utilization

```
npm run analyze:materialutilization
npm run analyze:materialutilization -- --expanded
```

This will examine all of the materials in the game, showing the least utilized ones (which are candidates for using more of before others). In expanded mode, it will show a lot more information about what is utilized, and how.

### Content Gaps

```
npm run analyze:contentgaps
npm run analyze:contentgaps -- --gap=<x>
npm run analyze:contentgaps -- --expanded
```

This will examine equipment types across the level range and look for excessive gaps in utilization (default of 4)

### Infusion Gaps

```
npm run analyze:infusiongaps
npm run analyze:infusiongaps -- --gap=<x>
npm run analyze:infusiongaps -- --expanded
```

This will examine infusion materials per stat across the level range and look for excessive gaps in utilization (default of 4), as well as duplicate infusion stat blocks.

### Tradeskill Gaps

```
npm run analyze:tradeskillgaps
npm run analyze:tradeskillgaps -- --level=<x>
npm run analyze:tradeskillgaps -- --expanded
```

This will look for tradeskill levels with no newly-introduced recipe, up to a tradeskill level (default: the highest level any recipe unlocks at).

### Skills

```
npm run analyze:skills
npm run analyze:skills -- --expanded
```

This will audit every skill: technique tags (Buff/Debuff/DamagesTarget/HealsTarget vs. what the technique actually does), family/tier consistency, and that each skill is assigned to a job path, monster, equipment, or affix. Also runs as part of `npm run validate`. In expanded mode, it prints an inventory of every skill and where it comes from.

### Node Levels

```
npm run analyze:nodelevels
npm run analyze:nodelevels -- --gap=<x>
```

This will examine all encounterable nodes in the game and sort them by level, showing their map and any gaps in levels (default of 2).

### Debuff Resistance

```
npm run analyze:debuffresistance
npm run analyze:debuffresistance -- --gap=<x>
```

This will examine all debuffs and show if they have any resistance allocated to them, and at what levels, factoring in the specified level gap (default of 4).

### The Simulator

```
npm run simulate -- --mode=curated --trials=1 --tick-budget=36000 --verbose=true
npm run simulate -- --mode=<exhaustive|curated> --trials=<1> --tick-budget=<60000> --workers=<N>
```

This will run the simulator to verify different parties and see how far they get. This will help make sure the game is playable with many different configurations of hero jobs. It will output a leaderboard as well as where each party gets stuck, if it does. A tick budget gives the party a certain amount of time to get to a certain place, and simulates a player playing for that length of time - 3600 ticks = 1 hour.

Scenarios (comp x strategy x trial) run across a pool of worker processes, one per CPU core by default - pass `--workers=1` to run everything serially in a single process instead (useful for debugging with breakpoints, since a forked worker can't be attached to the same way).

## Publishing the Mod Kit

Every release (a `v*` tag) uploads the mod kit to its own Cloudflare Pages project, so the hosted content editor can load the game as a modder's base and link the zip. The release still attaches `reform-modkit.zip` to the GitHub release too. The "Publish Mod Kit to Cloudflare" job in `release-tags.yml` does this, and it fails on its own without holding back the Windows builds.

One-time setup:

1. **Account ID:** in the Cloudflare dashboard, open Workers & Pages and copy "Account ID" from the right sidebar.
2. **API token:** My Profile > API Tokens > Create Token > Create Custom Token. Give it Account > Cloudflare Pages > Edit, scoped to your account. Copy the token right away, since it's only shown once.
3. **Pages project:** Workers & Pages > Create > Pages > Upload assets (not Connect to Git), or run `npx wrangler pages project create <name> --production-branch master`. The name you pick is `PAGES_MODKIT_PROJECT`.
4. **GitHub:** repo Settings > Secrets and variables > Actions.
   - Secrets tab: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
   - Variables tab: `PAGES_MODKIT_PROJECT`, and `EDITOR_ORIGIN` set to the editor's address (`https://modding.felfhenor.com`). Only that site is allowed to read the kit.
5. **Check it:** push a tag, or run it from your machine first (below). The job prints the `*.pages.dev` address.

To publish from your machine, put the same four values in a `.env` file at the repo root (it's gitignored) and run `npm run deploy:modkit`. `npm run deploy:modkit -- --dry-run` shows the upload command without sending anything.

If it fails:

- 403 or "Authentication error": the token is missing the Cloudflare Pages Edit permission.
- "Project not found": `PAGES_MODKIT_PROJECT` doesn't match the project's name.
- The account looks wrong: `CLOUDFLARE_ACCOUNT_ID` is from a different account than the token.

## Good-To-Knows

- To see the above, visit `/debug`. It's much more easily digestible than a bunch of CLI scripts.
