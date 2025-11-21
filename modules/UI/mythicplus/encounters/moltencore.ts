
// const creatures = {};
// const creatureCombat = {};
// // const allCreatures = 
// // [
// //     {
// //       "entry": 12099,
// //       "rank": 1,
// //       "name": "Firesworn"
// //     },
// //     {
// //       "entry": 11669,
// //       "rank": 1,
// //       "name": "Flame Imp"
// //     },
// //     {
// //       "entry": 12118,
// //       "rank": 3,
// //       "name": "Lucifron"
// //     },
// //     {
// //       "entry": 12119,
// //       "rank": 1,
// //       "name": "Flamewaker Protector"
// //     },
// //     {
// //       "entry": 12264,
// //       "rank": 3,
// //       "name": "Shazzrah"
// //     },
// //     {
// //       "entry": 12057,
// //       "rank": 3,
// //       "name": "Garr"
// //     },
// //     {
// //       "entry": 11671,
// //       "rank": 1,
// //       "name": "Core Hound"
// //     },
// //     {
// //       "entry": 12056,
// //       "rank": 3,
// //       "name": "Baron Geddon"
// //     },
// //     {
// //       "entry": 12101,
// //       "rank": 1,
// //       "name": "Lava Surger"
// //     },
// //     {
// //       "entry": 11673,
// //       "rank": 1,
// //       "name": "Ancient Core Hound"
// //     },
// //     {
// //       "entry": 12098,
// //       "rank": 3,
// //       "name": "Sulfuron Harbinger"
// //     },
// //     {
// //       "entry": 11662,
// //       "rank": 1,
// //       "name": "Flamewaker Priest"
// //     },
// //     {
// //       "entry": 11982,
// //       "rank": 3,
// //       "name": "Magmadar"
// //     },
// //     {
// //       "entry": 11988,
// //       "rank": 3,
// //       "name": "Golemagg the Incinerator"
// //     },
// //     {
// //       "entry": 11672,
// //       "rank": 1,
// //       "name": "Core Rager"
// //     },
// //     {
// //       "entry": 11659,
// //       "rank": 1,
// //       "name": "Molten Destroyer"
// //     },
// //     {
// //       "entry": 11658,
// //       "rank": 1,
// //       "name": "Molten Giant"
// //     },
// //     {
// //       "entry": 11668,
// //       "rank": 1,
// //       "name": "Firelord"
// //     },
// //     {
// //       "entry": 11666,
// //       "rank": 1,
// //       "name": "Firewalker"
// //     },
// //     {
// //       "entry": 12100,
// //       "rank": 1,
// //       "name": "Lava Reaver"
// //     },
// //     {
// //       "entry": 11667,
// //       "rank": 1,
// //       "name": "Flameguard"
// //     },
// //     {
// //       "entry": 11665,
// //       "rank": 1,
// //       "name": "Lava Annihilator"
// //     },
// //     {
// //       "entry": 12076,
// //       "rank": 1,
// //       "name": "Lava Elemental"
// //     },
// //     {
// //       "entry": 12259,
// //       "rank": 3,
// //       "name": "Gehennas"
// //     },
// //     {
// //       "entry": 11661,
// //       "rank": 1,
// //       "name": "Flamewaker"
// //     }
// //   ]

// // Every time the core hound respawns it needs to have 20% health reduction
// // const weakenCoreHounds: creature_event_on_spawn = (event: number, creature: Creature): boolean => {
// //     if(!creatures[creature.GetGUID()]) {
// //         creatures[creature.GetGUID()] = 1;
// //     } else {
// //         creatures[creature.GetGUID()]++;
// //     }

// //     if(creatures[creature.GetGUID()] < 5 &&  creatures[creature.GetGUID()] > 1) {
// //         creature.SetHealth(creature.GetMaxHealth() * 0.8);  
// //     }
    
// //     return false; // return true to stop normal action
// // };

// // RegisterCreatureEvent(11671, CreatureEvents.CREATURE_EVENT_ON_SPAWN, (...args) => weakenCoreHounds(...args));
    
