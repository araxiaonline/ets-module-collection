import { isFinalBoss } from "../classes/mapzones";

const InvisTriggerHalloween = 12999;
const VisualSpellH = 35847;
const RewardChestH = 951020;

// Zone IDs where Halloween chests can spawn
const ALLOWED_ZONES = [
    532, // Karazhan
    533, // Naxxramas
    44   // Scarlet Monastery Graveyard
];

// Mythic difficulty flag
const MYTHIC_DIFFICULTY = 3;

const showVisualSpellH: gameobject_event_on_spawn = (event: number, gameObject: GameObject) => {

    const invisCaster = gameObject.SpawnCreature(InvisTriggerHalloween, gameObject.GetX(), gameObject.GetY(), gameObject.GetZ(), 0, TempSummonType.TEMPSUMMON_MANUAL_DESPAWN);

    const entry = gameObject.GetEntry();
    invisCaster.CastSpellAoF(gameObject.GetX(), gameObject.GetY(), gameObject.GetZ(), VisualSpellH);
    
};

const removeVisualSpellH: gameobject_event_on_use = (event: number, gameObject: GameObject) => {
    const creatures = gameObject.GetCreaturesInRange(3, InvisTriggerHalloween);
    
    for(let i = 0; i < creatures.length; i++) {
        creatures[i].DespawnOrUnsummon();
    }    
    return false;
};

// Function to spawn Halloween chest when final boss is killed
const spawnHalloweenChest = (player: Player, boss: Creature): void => {
    const map = player.GetMap();
    
    // Check if in allowed zone
    const mapId = map.GetMapId();
    if (!ALLOWED_ZONES.includes(mapId)) {
        return;
    }

    
    // Get boss position for chest spawning
    const x = boss.GetX();
    const y = boss.GetY();
    const z = boss.GetZ();
    const o = boss.GetO();
    
    // Spawn the Halloween chest near the boss location (slightly offset to avoid collision)
    const chest = player.SummonGameObject(RewardChestH, x + 2, y + 2, z, o, 300); // 5 minute despawn timer
    
    if (chest) {
        PrintInfo(`Spawned Halloween chest ${RewardChestH} at ${x}, ${y}, ${z} after ${boss.GetName()} kill in zone ${mapId} on Mythic difficulty`);
        
        // Send spooky message to all players in the instance
        const players = map.GetPlayers(TeamId.TEAM_ALLIANCE).concat(map.GetPlayers(TeamId.TEAM_HORDE));
        for (let i = 0; i < players.length; i++) {
            const instancePlayer = players[i];
            if (instancePlayer) {
                instancePlayer.SendChatMessageToPlayer(
                    ChatMsg.CHAT_MSG_RAID_BOSS_EMOTE,
                    Language.LANG_COMMON,
                    `|cffFF6600🎃 A mysterious Halloween chest has materialized from the shadows! 🎃|r`,
                    instancePlayer
                );
            }
        }
    }
};

// Function to handle final boss kills and spawn Halloween chests
const handleHalloweenBossKill: player_event_on_kill_creature = (
    event: number,
    killer: Player,
    killed: Creature
): boolean => {
    // Check if the killed creature is a final boss
    PrintInfo("Checking if killed creature is a final boss for Halloween Chest")
    PrintInfo(`Killed ${killed.GetName()} ${killed.GetEntry()} is final Boss ${isFinalBoss(killed.GetEntry())}`);
    if (isFinalBoss(killed.GetEntry())) {
        spawnHalloweenChest(killer, killed);
    }
    
    return false; // Don't interfere with other event handlers
};

// // Register the Halloween chest visual effects
RegisterGameObjectEvent(RewardChestH, GameObjectEvents.GAMEOBJECT_EVENT_ON_SPAWN, (...args) => showVisualSpellH(...args));
RegisterGameObjectEvent(RewardChestH, GameObjectEvents.GAMEOBJECT_EVENT_ON_USE, (...args) => removeVisualSpellH(...args));

// Register the boss kill event handler for Halloween chest spawning
RegisterPlayerEvent(PlayerEvents.PLAYER_EVENT_ON_KILL_CREATURE, (...args) => handleHalloweenBossKill(...args));
