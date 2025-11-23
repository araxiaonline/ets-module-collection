/** @ts-expect-error */
let aio: AIO = {}; 

import { Logger } from "../../classes/logger";
import type { MythicPlusState } from "./mythicplus.state";
import { MythicEnchantments, ClassStatPriorities } from "../../constants/mythic-data";
import { ClassesMapping } from "../../constants/idmaps";
import { ItemAnalyzer, ItemRole } from "../../classes/item-analyzer";

const logger = new Logger("MythicPlusMod");

// PlayerGUID -> MythicPlusState
const StateStorage: Map<number, MythicPlusState> = new Map();

// This looks up the current group id for the player -1 indicates no group
function getPlayerGroupId(player: Player): number {    
    const result = CharDBQuery(`SELECT m.guid FROM acore_characters.characters c left join acore_characters.group_member m on c.guid = m.memberGuid where c.guid = ${player.GetGUID()}`);

    if(!result) {
        return -1;
    }

    return result.GetUInt32(0);
}

// Get the difficulty alread set for the player or group
function _getDifficulty(player: Player): number {
    const difficulty = player.GetDifficulty(); 
    const groupId = getPlayerGroupId(player);


    logger.debug(`MythicPlusMod: Getting difficulty for ${player.GetName()} with difficulty ${difficulty} and group ${groupId}`);

    if(groupId == -1) {
        aio.Handle(player, "MythicPlus", "SetDifficulty", difficulty);
    }

    const result = CharDBQuery(`SELECT difficulty FROM group_difficulty WHERE guid = ${groupId}`);
    if(result) {
        logger.debug(`MythicPlusMod: Setting difficulty for ${player.GetName()} to ${result.GetUInt32(0)}`);             
        return result.GetUInt32(0);
    } 
    return 0;
}

// Set the difficulty for the encounter
function _setDifficulty(player: Player, difficulty: number): void {          
    const groupId = getPlayerGroupId(player);
    const group = player.GetGroup();
    if(groupId == -1) {
        player.SendNotification('You must be in a group to set a mythic+ difficulty');        
        return;
    }
    logger.debug(`Setting difficulty for ${player.GetName()} to ${difficulty}`);    

    if(! group.IsLeader(player.GetGUID())) {
        return;
    }

    const map = player.GetMap();
    if(map.IsDungeon() != false) {
        player.SendNotification('You can not change the difficulty in a dungeon');        
        return;
    }

    // 0 is the lowest difficulty and 4 is the highest
    if(difficulty > 4) {
        logger.error(`Invalid difficulty set:  ${difficulty}`);
    }
  
    if(difficulty == 0) {
        CharDBExecute(`DELETE FROM group_difficulty WHERE guid = ${groupId}`);        
        return;
    }

    CharDBExecute(`REPLACE INTO group_difficulty (guid, difficulty) VALUES (${groupId}, ${difficulty})`);    
}

function SetDifficulty(this:void, player: Player, difficulty: number): void {
    _setDifficulty(player, difficulty);    
    aio.Handle(player, 'MythicPlus', 'UpdateState', StateStorage.get(player.GetGUIDLow()));     
}

// This is used to 
function _refreshState(player: Player) {
    if(player.IsInGroup()) {
        const groupId = getPlayerGroupId(player);
        const groupLeader = player.GetGroup().GetLeaderGUID();
        const isLeader = player.GetGUID() == groupLeader;
        const difficulty = _getDifficulty(player);
        StateStorage.set(player.GetGUIDLow(), {difficulty, inGroup: true, groupId, groupLeader, isLeader});
        return;
    } else {
        StateStorage.set(player.GetGUIDLow(), {difficulty: _getDifficulty(player), inGroup: false, groupId: -1, groupLeader: -1, isLeader: false});        
    }
}

// Update the state from what is on the server and send it back to the client. 
function GetState(this:void, player: Player): void {
    _refreshState(player);
    const state = StateStorage.get(player.GetGUIDLow());
    aio.Handle(player, 'MythicPlus', 'UpdateState', state);
}

// This is the command to open the mythic plus panel
const OpenUI: player_event_on_command = (event: number,player: Player, command: string): boolean => {
    if(command == 'mythicplus') {            
        const state = StateStorage.get(player.GetGUIDLow());
        logger.debug(`OpenUI command 
            player: ${player.GetName()}, 
            difficulty ${state.difficulty}, 
            groupId: ${state.groupId}, 
            groupLeader: ${state.groupLeader}, 
            isLeader: ${state.isLeader}`
        );
        aio.Handle(player, 'MythicPlus', 'ShowUI', StateStorage.get(player.GetGUIDLow())); 
        return false; 
    }
    return true; 
}; 

// This enables the client to fire a request to open the mythic plus panel after updating state
function ShowUI(this:void, player: Player): void {
    _refreshState(player);
    aio.Handle(player, 'MythicPlus', 'ShowUI', StateStorage.get(player.GetGUIDLow())); 
}

RegisterPlayerEvent(PlayerEvents.PLAYER_EVENT_ON_COMMAND, (...args) => OpenUI(...args));

const MPStartState: player_event_on_login = (_event: number, player: Player): void => {
    _refreshState(player);
    aio.Handle(player, 'MythicPlus', 'UpdateState', StateStorage.get(player.GetGUIDLow()));
};

// On login set up the mythic panel mod state for the player
RegisterPlayerEvent(PlayerEvents.PLAYER_EVENT_ON_LOGIN, (...args) => MPStartState(...args));

// const MPGroupDisband: group_event_on_disband = (_event: number, group: Group): void => {
//     const members = group.GetMembers();

//     for(let i = 0; i < members.length; i++) {
//         _refreshState(members[i]);
//         aio.Handle(members[i], 'MythicPlus', 'UpdateState', StateStorage.get(members[i].GetGUIDLow()));
//     }
// }

// RegisterGroupEvent(GroupEvents.GROUP_EVENT_ON_DISBAND, (...args) => MPGroupDisband(...args));

// When a leader change happens need to update the state storage for each leader to enable changes in the panel. 
// const MPLeaderChange: group_event_on_leader_change = (_event: number,group: Group, leader: number, oldLeader: number): void => {
//     _refreshState(GetPlayerByGUID(leader));
//     aio.Handle(GetPlayerByGUID(leader), 'MythicPlus', 'UpdateState', StateStorage.get(leader));

//     _refreshState(GetPlayerByGUID(oldLeader));
//     aio.Handle(GetPlayerByGUID(oldLeader), 'MythicPlus', 'UpdateState', StateStorage.get(oldLeader));
// }

// RegisterGroupEvent(GroupEvents.GROUP_EVENT_ON_LEADER_CHANGE, (...args) => MPLeaderChange(...args));


const DeletePlayerState: player_event_on_logout = (event: number, player: Player) => {
    StateStorage.delete(player.GetGUIDLow());
};

RegisterPlayerEvent(PlayerEvents.PLAYER_EVENT_ON_LOGOUT, (...args) => DeletePlayerState(...args));      

// API Handlers available to the client
const MPHandlers = aio.AddHandlers("MythicPlus", {    
    ShowUI,
    SetDifficulty, 
    GetState,
}); 

// --- Mythic Enchantment Logic ---

function GetEnchantmentForStat(stat: string): number | null {
    // Map stat names from priorities to enchantment effect names or logic
    // This is a simplified matching logic. In a real scenario, we'd need a more robust mapping.
    // For now, we search for the stat name in the enchantment name or effect.
    
    // Simple mapping for demonstration
    const statMap: {[key: string]: string} = {
        "Spell Power": "Spell Power",
        "Critical Strike": "Critical Strike",
        "Hit Rating": "Hit Rating",
        "Intellect": "Mana", // Approximation
        "Haste": "Haste",
        "Spirit": "Mana", // Approximation
        "Agility": "Agility",
        "Stamina": "Health",
        "Armor": "Defense", // Approximation
        "Defense Rating": "Defense",
        "Dodge Rating": "Dodge",
        "Expertise": "Expertise", // Might not exist in JSON
        "Strength": "Strength", // Might not exist in JSON
        "Armor Penetration": "Armor Penetration", // Might not exist in JSON
        "Attack Power": "Attack Power",
        "Mp5": "Mana per 5 sec",
        "Spell Crit": "Critical Strike",
        "Spell Haste": "Haste",
        "Block Value": "Block",
    };

    const targetEffect = statMap[stat];
    if (!targetEffect) return null;

    // Filter enchantments that match the target effect
    const candidates = MythicEnchantments.filter(e => e.name && e.name.includes(targetEffect));
    
    if (candidates.length === 0) return null;

    // Pick a random one
    const choice = candidates[Math.floor(Math.random() * candidates.length)];
    return choice.ID;
}

// ... (existing code)

const OnLootItem: player_event_on_loot_item = (event: number, player: Player, item: Item, count: number): void => {
    // 1. Check if Mythic+ is active (difficulty > 0)
    const state = StateStorage.get(player.GetGUIDLow());
    if (!state || state.difficulty <= 0) {
        return;
    }

    // 2. Check Item Quality (Epic or higher)
    if (item.GetQuality() < 4) { // 4 = Epic
        return;
    }

    // 3. Analyze Item Role
    const analyzer = new ItemAnalyzer(item);
    const role = analyzer.GetRole();

    if (role === ItemRole.UNKNOWN) {
        // Fallback or skip? Let's skip for now to avoid weird enchants.
        return;
    }

    // 4. Pick a stat based on Role
    const targetStat = analyzer.GetBestStatForRole(role);

    // 5. Find enchantment
    const enchantId = GetEnchantmentForStat(targetStat);

    if (enchantId) {
        // Apply enchantment to Slot 7 (Bonus Slot) to avoid conflicts with standard enchants (Slot 0) or sockets.
        // Standard slots: 0=Perm, 1=Temp, 2-4=Sockets, 5=Bonus, 6=Prismatic
        const BONUS_SLOT = 7; 
        item.SetEnchantment(BONUS_SLOT, enchantId); 
        player.SendNotification(`Mythic Bonus! Your ${item.GetItemLink()} (${role}) was enchanted with ${targetStat}!`);
        logger.info(`Applied enchantment ${enchantId} (${targetStat}) to ${item.GetName()} [${role}] for ${player.GetName()} in slot ${BONUS_SLOT}`);
    }
};

RegisterPlayerEvent(PlayerEvents.PLAYER_EVENT_ON_LOOT_ITEM, (...args) => OnLootItem(...args));
 