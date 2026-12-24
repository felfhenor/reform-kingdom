
## 1.0.1 (2026-12-24)


### Bug Fixes

* **achievement:** mods can't affect achievements
* **combat:** charged skill targetting remains true to the players choices
* **combat:** combat should use seeded rng for random targetting
* **combat:** enemies that have a revive roll will roll their revive at the end of the round even in manual mode, even if they're dead
* **combat:** fleeing combat should not reset hp to pre-fight values
* **combat:** revived heroes start with their max health
* **combat:** skip a heroes turn in manual mode while waiting for a potential revive roll
* **core:** armory effects get updated at more points (when equipment is consumed, etc)
* **core:** auto save only saves once per tick now
* **core:** fix potential tick drifting for strange situations
* **decree:** auto farm will no longer do weird things when changing it mid-transit
* **decree:** decree will not target untargetable gathering nodes
* **i18n:** remove more hardcoded strings
* **perf:** performance of town workers is much faster now
* **setup:** heroes need a name
* **ui:** don't allow multiple clicks on start game button
* **ui:** dragging at a scale other than 1 works as expected
* **ui:** fix an edge case with regalias replacing burst/combat orders that are otherwise unsaved
* **ui:** fix some sprites not being cleaned up
* **ui:** more disabled buttons give a reason for why
* **ui:** no longer possible to set a decree/combat order value to NaN
* **ui:** tradeskill max value should be 100%


### Features

* **combat:** EP regen from spirit when doing a non-EP attack
* **ui:** add astral projector active indicator
* **ui:** add search to armory
* **ui:** better adventure log search fucntionality
* **ui:** call out when devourer's pathway is blocked
* **ui:** show # commissions available to turn in
* **ui:** show # items a hero can't equip but go in the same slot
* **ui:** show total cost when buying something in multiples
* **ui:** support filtering worker-specific messages out of adventure log overlay
