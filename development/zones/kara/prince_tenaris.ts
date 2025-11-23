/**
 * Prince Tenris Mirkblood - Karazhan Boss
 * This module handles the combat mechanics for Prince Tenris Mirkblood
 */

const PRINCE_TENRIS_NPC_ID = 28194; // The id of Prince Tenris Mirkblood

const PRINCE_TENRIS_SPELL_IDS = {
    BLOOD_MIRROR: 70838,
    SUMMON_SANGUINE_SPIRIT: 51280,
    SANGUINE_STRIKE: 51285,
    BLOOD_SWOOP: 50923
};

function PrinceTenrisCastBloodMirror(delay: number, repeats: number, creature: Creature): void {
    const raidMembers = creature.GetPlayersInRange(100); // Get all raid members in range
    if (raidMembers.length > 0) {
        const targetIndex = Math.floor(Math.random() * raidMembers.length);
        const randomTarget = raidMembers[targetIndex];
        if (randomTarget) {
            creature.CastSpell(randomTarget, PRINCE_TENRIS_SPELL_IDS.BLOOD_MIRROR);
        }
    }
}

function PrinceTenrisCastSanguineSpirit(delay: number, repeats: number, creature: Creature): void {
    const victim = creature.GetVictim();
    if (victim) {
        creature.CastSpell(victim, PRINCE_TENRIS_SPELL_IDS.SUMMON_SANGUINE_SPIRIT, true);
    }
}

function PrinceTenrisCastSanguineStrike(delay: number, repeats: number, creature: Creature): void {
    const victim = creature.GetVictim();
    if (victim) {
        creature.CastSpell(victim, PRINCE_TENRIS_SPELL_IDS.SANGUINE_STRIKE);
    }
}

function PrinceTenrisCastBloodSwoop(delay: number, repeats: number, creature: Creature): void {
    const raidMembers = creature.GetPlayersInRange(100); // Get all raid members in range
    if (raidMembers.length > 0) {
        const targetIndex = Math.floor(Math.random() * raidMembers.length);
        const randomTarget = raidMembers[targetIndex];
        if (randomTarget) {
            creature.CastSpell(randomTarget, PRINCE_TENRIS_SPELL_IDS.BLOOD_SWOOP);
        }
    }
}

const PrinceTenrisOnEnterCombat: creature_event_on_enter_combat = (event: number, creature: Creature, target: Unit) => {
    creature.RegisterEvent(PrinceTenrisCastBloodMirror, Math.floor(Math.random() * (42000 - 26000 + 1)) + 26000, 0);
    creature.RegisterEvent(PrinceTenrisCastSanguineSpirit, Math.floor(Math.random() * (20000 - 14000 + 1)) + 14000, 0);
    creature.RegisterEvent(PrinceTenrisCastSanguineStrike, Math.floor(Math.random() * (21000 - 13000 + 1)) + 13000, 0);
    creature.RegisterEvent(PrinceTenrisCastBloodSwoop, 23000, 0);
    return false;
};

const PrinceTenrisOnLeaveCombat: creature_event_on_leave_combat = (event: number, creature: Creature) => {
    creature.RemoveEvents();
    return false;
};

const PrinceTenrisOnDied: creature_event_on_died = (event: number, creature: Creature, killer: Unit) => {
    creature.RemoveEvents();
    return false;
};

RegisterCreatureEvent(
    PRINCE_TENRIS_NPC_ID,
    CreatureEvents.CREATURE_EVENT_ON_ENTER_COMBAT,
    (...args) => PrinceTenrisOnEnterCombat(...args)
);

RegisterCreatureEvent(
    PRINCE_TENRIS_NPC_ID,
    CreatureEvents.CREATURE_EVENT_ON_LEAVE_COMBAT,
    (...args) => PrinceTenrisOnLeaveCombat(...args)
);

RegisterCreatureEvent(
    PRINCE_TENRIS_NPC_ID,
    CreatureEvents.CREATURE_EVENT_ON_DIED,
    (...args) => PrinceTenrisOnDied(...args)
);
