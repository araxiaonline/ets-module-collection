/**
 * Necrolord Varkul - Blackrock Depths Boss
 * This module handles the combat mechanics for Necrolord Varkul
 */

const VARKUL_NPC_ID = 400125;

const VARKUL_SPELL_IDS = {
    SHADOW_BOLT: 12739,
    FROST_NOVA: 9915,
    FROST_ARMOR: 10220,
    RAISE_DEAD: 52478,
    BLINK: 1953,
    SHADOWFLAME: 47897
};

const VARKUL_YELL_IDS = {
    AGGRO: "The Scourge shall consume all who dare enter these depths!",
    RAISE_DEAD: "Rise, my minions! Feast on their flesh!",
    KILLED_PLAYER: "Your soul now belongs to the Scourge!"
};

function VarkulCastShadowBolt(delay: number, repeats: number, creature: Creature): void {
    const victim = creature.GetVictim();
    if (victim) {
        creature.CastSpell(victim, VARKUL_SPELL_IDS.SHADOW_BOLT, false);
    }
}

function VarkulCastFrostNova(delay: number, repeats: number, creature: Creature): void {
    const victim = creature.GetVictim();
    if (victim) {
        creature.CastSpell(victim, VARKUL_SPELL_IDS.FROST_NOVA, true);
    }
}

function VarkulCastFrostArmor(delay: number, repeats: number, creature: Creature): void {
    creature.CastSpell(creature, VARKUL_SPELL_IDS.FROST_ARMOR, true);
}

function VarkulCastRaiseDead(delay: number, repeats: number, creature: Creature): void {
    creature.SendUnitYell(VARKUL_YELL_IDS.RAISE_DEAD, 0);
    creature.CastSpell(creature, VARKUL_SPELL_IDS.RAISE_DEAD, true);
}

function VarkulCastBlink(delay: number, repeats: number, creature: Creature): void {
    creature.CastSpell(creature, VARKUL_SPELL_IDS.BLINK, true);
    const nearestPlayer = creature.GetNearestPlayer(30, 1);
    if (nearestPlayer) {
        creature.AttackStart(nearestPlayer);
    }

    if (Math.floor(Math.random() * 2) + 1 === 1) {
        creature.RegisterEvent(VarkulCastBlink, 1000, 1);
    }
}

function VarkulCastShadowflame(delay: number, repeats: number, creature: Creature): void {
    if (Math.floor(Math.random() * 4) + 1 <= 3) {
        const victim = creature.GetVictim();
        if (victim) {
            creature.CastSpell(victim, VARKUL_SPELL_IDS.SHADOWFLAME, false);
        }
    }
}

const VarkulOnEnterCombat: creature_event_on_enter_combat = (event: number, creature: Creature, target: Unit) => {
    creature.SendUnitYell(VARKUL_YELL_IDS.AGGRO, 0);
    creature.RegisterEvent(VarkulCastShadowBolt, Math.floor(Math.random() * (6000 - 4000 + 1)) + 4000, 0);
    creature.RegisterEvent(VarkulCastFrostNova, Math.floor(Math.random() * (14000 - 10000 + 1)) + 10000, 0);
    creature.RegisterEvent(VarkulCastFrostArmor, 1000, 1);
    creature.RegisterEvent(VarkulCastRaiseDead, Math.floor(Math.random() * (17000 - 13000 + 1)) + 13000, 0);
    creature.RegisterEvent(VarkulCastBlink, Math.floor(Math.random() * (20000 - 16000 + 1)) + 16000, 0);
    creature.RegisterEvent(VarkulCastShadowflame, 16000, 0);
    return false;
};

const VarkulOnLeaveCombat: creature_event_on_leave_combat = (event: number, creature: Creature) => {
    creature.RemoveEvents();
    return false;
};

const VarkulOnTargetDied: creature_event_on_target_died = (event: number, creature: Creature, victim: Unit) => {
    creature.SendUnitYell(VARKUL_YELL_IDS.KILLED_PLAYER, 0);
    return false;
};

const VarkulOnDied: creature_event_on_died = (event: number, creature: Creature, killer: Unit) => {
    creature.RemoveEvents();
    return false;
};

const VarkulOnSpawn: creature_event_on_spawn = (event: number, creature: Creature) => {
    creature.SetEquipmentSlots(60132, 0, 0);
    return false;
};

RegisterCreatureEvent(
    VARKUL_NPC_ID,
    CreatureEvents.CREATURE_EVENT_ON_ENTER_COMBAT,
    (...args) => VarkulOnEnterCombat(...args)
);

RegisterCreatureEvent(
    VARKUL_NPC_ID,
    CreatureEvents.CREATURE_EVENT_ON_LEAVE_COMBAT,
    (...args) => VarkulOnLeaveCombat(...args)
);

RegisterCreatureEvent(
    VARKUL_NPC_ID,
    CreatureEvents.CREATURE_EVENT_ON_TARGET_DIED,
    (...args) => VarkulOnTargetDied(...args)
);

RegisterCreatureEvent(
    VARKUL_NPC_ID,
    CreatureEvents.CREATURE_EVENT_ON_DIED,
    (...args) => VarkulOnDied(...args)
);

RegisterCreatureEvent(
    VARKUL_NPC_ID,
    CreatureEvents.CREATURE_EVENT_ON_SPAWN,
    (...args) => VarkulOnSpawn(...args)
);
