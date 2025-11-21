/**
 * Combat Resurrection System
 * 
 * Allows players to resurrect fallen allies during combat with:
 * - 5-second channeling time
 * - Proximity requirement (5 yards)
 * - Movement/damage/spell interruption
 * - 60-second cooldown
 * - Group membership requirement
 * - Visual and audio feedback
 */

/** @noSelfInFile **/

/** @ts-expect-error */
let aio: AIO = {};

// ============================================================================
// CONFIGURATION
// ============================================================================

interface CombatRezConfig {
  // Core mechanics
  channelTime: number;           // Time in seconds to complete resurrection
  maxRange: number;              // Maximum distance in yards between players
  healthPercent: number;         // Health percentage restored on resurrection (0.0 - 1.0)
  manaPercent: number;           // Mana percentage restored on resurrection (0.0 - 1.0)
  resurrectSickness: boolean;    // Apply resurrection sickness debuff
  
  // Restrictions
  allowInCombat: boolean;        // Allow resurrection while in combat
  requireGroupMember: boolean;   // Require players to be in same group
  cooldownSeconds: number;       // Cooldown per player before they can rez again
  maxSimultaneousRez: number;    // Max number of people that can rez same target
  
  // Interruption conditions
  interruptOnMovement: boolean;  // Cancel if resurrector moves
  interruptOnDamage: boolean;    // Cancel if resurrector takes damage
  interruptOnSpellCast: boolean; // Cancel if resurrector casts a spell
  movementTolerance: number;     // Distance in yards resurrector can move before interrupt
  
  // Visual/Audio
  castBarSpellId: number;        // Spell ID for cast bar visual effect
  channelSpellId: number;        // Spell ID for channeling visual
  soundStart: number;            // Sound ID when starting resurrection
  soundComplete: number;         // Sound ID when resurrection completes
  soundInterrupt: number;        // Sound ID when interrupted
  
  // Debugging
  enableDebugMessages: boolean;  // Show debug messages to players
}

const CONFIG: CombatRezConfig = {
  // Core mechanics
  channelTime: 5.0,              // 5 seconds to complete
  maxRange: 5.0,                 // 5 yards maximum distance
  healthPercent: 0.30,           // Resurrect with 30% health
  manaPercent: 0.20,             // Resurrect with 20% mana
  resurrectSickness: false,      // No resurrection sickness
  
  // Restrictions
  allowInCombat: true,           // Allow mid-combat resurrection
  requireGroupMember: true,      // Must be in same group
  cooldownSeconds: 60,           // 60 second cooldown per player
  maxSimultaneousRez: 1,         // Only one person can rez a target at a time
  
  // Interruption conditions
  interruptOnMovement: true,     // Cancel if resurrector moves
  interruptOnDamage: true,       // Cancel if resurrector takes damage
  interruptOnSpellCast: true,    // Cancel if resurrector casts spell
  movementTolerance: 2.0,        // 2 yards movement tolerance
  
  // Visual/Audio (WoW 3.3.5a spell IDs and sounds)
  castBarSpellId: 2006,          // Resurrection spell for cast bar
  channelSpellId: 2006,          // Resurrection visual effect
  soundStart: 8212,              // Holy spell sound
  soundComplete: 12867,          // Success/completion sound
  soundInterrupt: 847,           // Error/interrupt sound
  
  // Debugging
  enableDebugMessages: true,     // Show debug messages
};

// ============================================================================
// STATE TRACKING
// ============================================================================

interface RezAttempt {
  rezzerGuid: number;            // GUID of player performing resurrection
  targetGuid: number;            // GUID of dead player being resurrected
  elapsedTime: number;           // Current elapsed time in ms (updated by timed event)
  startTimestamp: number;        // Server timestamp when started (for damage tracking)
  startX: number;                // Starting X coordinate of resurrector
  startY: number;                // Starting Y coordinate of resurrector
  startZ: number;                // Starting Z coordinate of resurrector
  mapId: number;                 // Map ID where resurrection is happening
  instanceId: number;            // Instance ID
  timerEventId: number;          // Timed event ID for the 100ms ticker
}

// Active resurrection attempts - key is resurrector GUID
const activeRezAttempts: Map<number, RezAttempt> = new Map();

// Resurrection cooldowns - key is player GUID, value is timestamp when cooldown expires
const rezCooldowns: Map<number, number> = new Map();

// Track damage taken for interruption - key is player GUID, value is last damage timestamp
const lastDamageTaken: Map<number, number> = new Map();

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

// Simple timestamp counter (incremented by MAP_EVENT_ON_UPDATE)
let serverTimestamp = 0;

/**
 * Get current server time in milliseconds
 */
function GetServerTimeMs(): number {
  return serverTimestamp;
}

/**
 * Check if a player is on cooldown for resurrection
 */
function IsOnCooldown(playerGuid: number): boolean {
  const cooldownExpiry = rezCooldowns.get(playerGuid);
  if (!cooldownExpiry) return false;
  
  const currentTime = GetServerTimeMs();
  if (currentTime >= cooldownExpiry) {
    rezCooldowns.delete(playerGuid);
    return false;
  }
  
  return true;
}

/**
 * Get remaining cooldown time in seconds
 */
function GetRemainingCooldown(playerGuid: number): number {
  const cooldownExpiry = rezCooldowns.get(playerGuid);
  if (!cooldownExpiry) return 0;
  
  const currentTime = GetServerTimeMs();
  const remaining = Math.max(0, cooldownExpiry - currentTime);
  return Math.ceil(remaining / 1000);
}

/**
 * Set cooldown for a player
 */
function SetCooldown(playerGuid: number): void {
  const currentTime = GetServerTimeMs();
  const cooldownExpiry = currentTime + (CONFIG.cooldownSeconds * 1000);
  rezCooldowns.set(playerGuid, cooldownExpiry);
}

/**
 * Calculate distance between two players
 */
function GetPlayerDistance(player1: Player, player2: Player): number {
  const [x1, y1, z1] = player1.GetLocation();
  const [x2, y2, z2] = player2.GetLocation();
  
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Check if resurrector has moved too far from starting position
 */
function HasMovedTooFar(attempt: RezAttempt, currentX: number, currentY: number, currentZ: number): boolean {
  const dx = currentX - attempt.startX;
  const dy = currentY - attempt.startY;
  const dz = currentZ - attempt.startZ;
  
  const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  return distance > CONFIG.movementTolerance;
}

/**
 * Find dead player near the resurrector
 */
function FindNearbyDeadPlayer(resurrector: Player): Player | null {
  const nearbyPlayers = resurrector.GetPlayersInRange(CONFIG.maxRange);
  
  for (let i = 0; i < nearbyPlayers.length; i++) {
    const player = nearbyPlayers[i];
    if (player.IsDead() && player.GetGUIDLow() !== resurrector.GetGUIDLow()) {
      return player;
    }
  }
  
  return null;
}

/**
 * Count how many players are currently resurrecting the target
 */
function CountActiveRezzersForTarget(targetGuid: number): number {
  let count = 0;
  activeRezAttempts.forEach((attempt) => {
    if (attempt.targetGuid === targetGuid) {
      count++;
    }
  });
  return count;
}

/**
 * Send debug message if debugging is enabled
 */
function DebugMessage(player: Player, message: string): void {
  if (CONFIG.enableDebugMessages) {
    player.SendBroadcastMessage(`[Combat Rez Debug] ${message}`);
  }
}

// ============================================================================
// VALIDATION FUNCTIONS
// ============================================================================

/**
 * Check if a player can start resurrecting another player
 */
function CanStartResurrection(resurrector: Player, target: Player): [boolean, string] {
  // Check if resurrector is valid
  if (!resurrector || !resurrector.IsInWorld()) {
    return [false, "Resurrector is not valid"];
  }
  
  // Check if target is valid
  if (!target || !target.IsInWorld()) {
    return [false, "Target is not valid"];
  }
  
  // Check if resurrector is alive
  if (resurrector.IsDead()) {
    return [false, "You must be alive to resurrect others"];
  }
  
  // Check if target is dead
  if (!target.IsDead()) {
    return [false, "Target is not dead"];
  }
  
  // Check if resurrector is already resurrecting someone
  if (activeRezAttempts.has(resurrector.GetGUIDLow())) {
    return [false, "You are already resurrecting someone"];
  }
  
  // Check cooldown
  if (IsOnCooldown(resurrector.GetGUIDLow())) {
    const remaining = GetRemainingCooldown(resurrector.GetGUIDLow());
    return [false, `You must wait ${remaining} seconds before resurrecting again`];
  }
  
  // Check if too many people are already resurrecting this target
  const activeRezzers = CountActiveRezzersForTarget(target.GetGUIDLow());
  if (activeRezzers >= CONFIG.maxSimultaneousRez) {
    return [false, "Someone is already resurrecting this player"];
  }
  
  // Check combat restriction
  if (!CONFIG.allowInCombat && resurrector.IsInCombat()) {
    return [false, "You cannot resurrect while in combat"];
  }
  
  // Check group membership
  if (CONFIG.requireGroupMember) {
    const rezzerGroup = resurrector.GetGroup();
    const targetGroup = target.GetGroup();
    
    if (!rezzerGroup || !targetGroup) {
      return [false, "You must be in the same group to resurrect"];
    }
    
    if (rezzerGroup.GetGUID() !== targetGroup.GetGUID()) {
      return [false, "You must be in the same group to resurrect"];
    }
  }
  
  // Check distance
  const distance = GetPlayerDistance(resurrector, target);
  if (distance > CONFIG.maxRange) {
    return [false, `Target is too far away (${Math.floor(distance)} yards)`];
  }
  
  // Check if on same map
  if (resurrector.GetMapId() !== target.GetMapId()) {
    return [false, "Target is on a different map"];
  }
  
  return [true, "OK"];
}

// ============================================================================
// CORE RESURRECTION FUNCTIONS
// ============================================================================

/**
 * Timed event that updates elapsed time every 100ms
 */
function OnResurrectionTimer(delay: number, repeats: number, resurrector: Player): void {
  const attempt = activeRezAttempts.get(resurrector.GetGUIDLow());
  if (!attempt) return;
  
  // Increment elapsed time by the delay (100ms)
  attempt.elapsedTime += delay;
  
  // Check if complete
  const channelTimeMs = CONFIG.channelTime * 1000;
  if (attempt.elapsedTime >= channelTimeMs) {
    const target = GetPlayerByGUID(attempt.targetGuid);
    if (target) {
      CompleteResurrection(resurrector, target);
    }
  }
}

/**
 * Start a resurrection attempt
 */
function StartResurrection(resurrector: Player, target: Player): boolean {
  const [canStart, reason] = CanStartResurrection(resurrector, target);
  
  if (!canStart) {
    resurrector.SendBroadcastMessage(reason);
    resurrector.PlayDirectSound(CONFIG.soundInterrupt);
    DebugMessage(resurrector, `Cannot start resurrection: ${reason}`);
    return false;
  }
  
  const [x, y, z] = resurrector.GetLocation();
  const channelTimeMs = CONFIG.channelTime * 1000;
  
  // Register 100ms timer event - will run for channelTime duration
  const timerEventId = resurrector.RegisterEvent(OnResurrectionTimer, 100, Math.ceil(channelTimeMs / 100));
  
  const attempt: RezAttempt = {
    rezzerGuid: resurrector.GetGUIDLow(),
    targetGuid: target.GetGUIDLow(),
    elapsedTime: 0,
    startTimestamp: GetServerTimeMs(),
    startX: x,
    startY: y,
    startZ: z,
    mapId: resurrector.GetMapId(),
    instanceId: resurrector.GetInstanceId(),
    timerEventId: timerEventId,
  };
  
  activeRezAttempts.set(resurrector.GetGUIDLow(), attempt);
  
  // Visual and audio feedback
  resurrector.PlayDirectSound(CONFIG.soundStart);
  resurrector.CastSpell(resurrector, CONFIG.channelSpellId, true);
  
  // Notify both players
  resurrector.SendBroadcastMessage(`Resurrecting ${target.GetName()}... Stay still!`);
  target.SendBroadcastMessage(`${resurrector.GetName()} is resurrecting you...`);
  
  // Send to client UI
  aio.Handle(resurrector, "CombatRez", "OnResurrectionStarted", target.GetName());
  
  DebugMessage(resurrector, `Started resurrection of ${target.GetName()}`);
  
  return true;
}

/**
 * Complete a resurrection attempt
 */
function CompleteResurrection(resurrector: Player, target: Player): void {
  const attempt = activeRezAttempts.get(resurrector.GetGUIDLow());
  if (!attempt) return;
  
  // Cancel the timed event
  if (attempt.timerEventId) {
    resurrector.RemoveEventById(attempt.timerEventId);
  }
  
  // Remove the attempt
  activeRezAttempts.delete(resurrector.GetGUIDLow());
  
  // Set cooldown
  SetCooldown(resurrector.GetGUIDLow());
  
  // Resurrect the target
  target.ResurrectPlayer(CONFIG.healthPercent, CONFIG.resurrectSickness);
  
  // Restore mana if applicable
  if (target.GetPowerType() === Powers.POWER_MANA) {
    const maxMana = target.GetMaxPower(Powers.POWER_MANA);
    const manaToRestore = Math.floor(maxMana * CONFIG.manaPercent);
    target.SetPower(Powers.POWER_MANA, manaToRestore);
  }
  
  // Visual and audio feedback
  resurrector.PlayDirectSound(CONFIG.soundComplete);
  target.PlayDirectSound(CONFIG.soundComplete);
  
  // Notify both players
  resurrector.SendBroadcastMessage(`Successfully resurrected ${target.GetName()}!`);
  target.SendBroadcastMessage(`You have been resurrected by ${resurrector.GetName()}!`);
  
  // Send to client UI
  aio.Handle(resurrector, "CombatRez", "OnResurrectionComplete", true, `Successfully resurrected ${target.GetName()}!`);
  
  DebugMessage(resurrector, `Completed resurrection of ${target.GetName()}`);
}

/**
 * Interrupt a resurrection attempt
 */
function InterruptResurrection(rezzerGuid: number, reason: string): void {
  const attempt = activeRezAttempts.get(rezzerGuid);
  if (!attempt) return;
  
  // Get the resurrector player
  const resurrector = GetPlayerByGUID(rezzerGuid);
  
  // Cancel the timed event
  if (resurrector && attempt.timerEventId) {
    resurrector.RemoveEventById(attempt.timerEventId);
  }
  
  // Remove the attempt
  activeRezAttempts.delete(rezzerGuid);
  
  if (resurrector) {
    resurrector.PlayDirectSound(CONFIG.soundInterrupt);
    resurrector.SendBroadcastMessage(`Resurrection interrupted: ${reason}`);
    resurrector.InterruptSpell(CurrentSpellTypes.CURRENT_CHANNELED_SPELL);
    
    // Send to client UI
    aio.Handle(resurrector, "CombatRez", "OnResurrectionInterrupted", reason);
    
    DebugMessage(resurrector, `Resurrection interrupted: ${reason}`);
  }
  
  // Notify the target
  const target = GetPlayerByGUID(attempt.targetGuid);
  if (target) {
    target.SendBroadcastMessage(`Resurrection interrupted!`);
  }
}

/**
 * Update all active resurrection attempts
 */
function UpdateResurrections(diff: number): void {
  const currentTime = GetServerTimeMs();
  const channelTimeMs = CONFIG.channelTime * 1000;
  
  // Create array of attempts to avoid modifying map during iteration
  const attempts: RezAttempt[] = [];
  activeRezAttempts.forEach((attempt) => attempts.push(attempt));
  
  for (const attempt of attempts) {
    const resurrector = GetPlayerByGUID(attempt.rezzerGuid);
    const target = GetPlayerByGUID(attempt.targetGuid);
    
    // Validate both players still exist
    if (!resurrector || !target) {
      InterruptResurrection(attempt.rezzerGuid, "Player no longer available");
      continue;
    }
    
    // Check if resurrector is still alive
    if (resurrector.IsDead()) {
      InterruptResurrection(attempt.rezzerGuid, "You died");
      continue;
    }
    
    // Check if target is still dead
    if (!target.IsDead()) {
      InterruptResurrection(attempt.rezzerGuid, "Target is no longer dead");
      continue;
    }
    
    // Check if players are still on same map
    if (resurrector.GetMapId() !== attempt.mapId || target.GetMapId() !== attempt.mapId) {
      InterruptResurrection(attempt.rezzerGuid, "Map changed");
      continue;
    }
    
    // Check distance
    const distance = GetPlayerDistance(resurrector, target);
    if (distance > CONFIG.maxRange) {
      InterruptResurrection(attempt.rezzerGuid, "Target moved too far away");
      continue;
    }
    
    // Check if resurrector moved too far
    if (CONFIG.interruptOnMovement) {
      const [x, y, z] = resurrector.GetLocation();
      if (HasMovedTooFar(attempt, x, y, z)) {
        InterruptResurrection(attempt.rezzerGuid, "You moved too far");
        continue;
      }
    }
    
    // Check if resurrector took damage
    if (CONFIG.interruptOnDamage) {
      const lastDamage = lastDamageTaken.get(attempt.rezzerGuid);
      if (lastDamage && lastDamage > attempt.startTimestamp) {
        InterruptResurrection(attempt.rezzerGuid, "You took damage");
        continue;
      }
    }
    
    // elapsedTime is updated by the timed event, just read it
    // Send progress updates to client UI
    const progress = Math.floor((attempt.elapsedTime / channelTimeMs) * 100);
    const lastProgress = Math.floor(((attempt.elapsedTime - diff) / channelTimeMs) * 100);
    
    // Update UI every 10% or on significant changes
    if (Math.floor(progress / 10) !== Math.floor(lastProgress / 10)) {
      aio.Handle(resurrector, "CombatRez", "OnResurrectionProgress", progress, target.GetName());
      
      if (CONFIG.enableDebugMessages) {
        DebugMessage(resurrector, `Resurrection progress: ${progress}%`);
      }
    }
  }
}

// ============================================================================
// EVENT HANDLERS
// ============================================================================

/**
 * Handle player death - track for damage interruption
 */
const OnPlayerKilled: player_event_on_killed_by_creature = (
  event: number,
  killer: Creature,
  killed: Player
) => {
  // If player was resurrecting someone, interrupt it
  if (activeRezAttempts.has(killed.GetGUIDLow())) {
    InterruptResurrection(killed.GetGUIDLow(), "You died");
  }
};

/**
 * Handle spell cast - interrupt resurrection if configured
 */
const OnSpellCast: player_event_on_spell_cast = (
  event: number,
  player: Player,
  spell: Spell,
  skipCheck: boolean
) => {
  if (!CONFIG.interruptOnSpellCast) return;
  
  // Don't interrupt for the channeling spell itself
  if (spell.GetEntry() === CONFIG.channelSpellId) return;
  
  // If player is resurrecting someone, interrupt it
  if (activeRezAttempts.has(player.GetGUIDLow())) {
    InterruptResurrection(player.GetGUIDLow(), "You cast a spell");
  }
};

/**
 * Handle map updates - track resurrection progress
 */
const OnMapUpdate: map_event_on_update = (
  event: number,
  map: EMap,
  diff: number
) => {
  // Increment server timestamp
  serverTimestamp += diff;
  
  UpdateResurrections(diff);
};

/**
 * Handle player entering combat - track for damage interruption
 */
const OnEnterCombat: player_event_on_enter_combat = (
  event: number,
  player: Player,
  enemy: Unit
) => {
  // Mark that player took damage (entering combat implies damage)
  lastDamageTaken.set(player.GetGUIDLow(), GetServerTimeMs());
};

/**
 * Handle player logout - cleanup
 */
const OnLogout: player_event_on_logout = (
  event: number,
  player: Player
) => {
  const playerGuid = player.GetGUIDLow();
  
  // Interrupt any active resurrection
  if (activeRezAttempts.has(playerGuid)) {
    InterruptResurrection(playerGuid, "You logged out");
  }
  
  // Clean up damage tracking
  lastDamageTaken.delete(playerGuid);
};

// ============================================================================
// COMMAND HANDLER (for testing and manual triggering)
// ============================================================================

/**
 * Handle player commands for resurrection
 */
const OnCommand: player_event_on_command = (
  event: number,
  player: Player,
  command: string
): boolean => {
  const [cmd, ...args] = command.toLowerCase().split(" ");
  
  if (cmd === "rez" || cmd === "resurrect") {
    const target = FindNearbyDeadPlayer(player);
    
    if (!target) {
      player.SendBroadcastMessage("No dead players nearby.");
      return false;
    }
    
    StartResurrection(player, target);
    return false;
  }
  
  if (cmd === "rezstatus") {
    const attempt = activeRezAttempts.get(player.GetGUIDLow());
    if (attempt) {
      const progress = Math.floor((attempt.elapsedTime / (CONFIG.channelTime * 1000)) * 100);
      player.SendBroadcastMessage(`Resurrection in progress: ${progress}%`);
    } else {
      player.SendBroadcastMessage("No active resurrection.");
    }
    
    if (IsOnCooldown(player.GetGUIDLow())) {
      const remaining = GetRemainingCooldown(player.GetGUIDLow());
      player.SendBroadcastMessage(`Cooldown: ${remaining} seconds remaining`);
    }
    
    return false;
  }
  
  return true; // Let other commands pass through
};

// ============================================================================
// AIO HANDLERS (Server-side)
// ============================================================================

/**
 * Handle client request to start resurrection
 */
function HandleStartResurrection(player: Player, targetName: string): void {
  // Find the target player by name
  const target = GetPlayerByName(targetName);
  
  if (!target) {
    player.SendBroadcastMessage(`Could not find player: ${targetName}`);
    aio.Handle(player, "CombatRez", "OnResurrectionComplete", false, `Could not find player: ${targetName}`);
    return;
  }
  
  StartResurrection(player, target);
}

// ============================================================================
// AIO HANDLERS (Server-side)
// ============================================================================

const CombatRezServerHandlers = {
  StartResurrection: (player: Player, targetName: string) => {
    HandleStartResurrection(player, targetName);
  },
};

// Register the handlers with AIO
aio.AddHandlers("CombatRez", CombatRezServerHandlers);

// ============================================================================
// EVENT REGISTRATION
// ============================================================================

// Register player events
RegisterPlayerEvent(
  PlayerEvents.PLAYER_EVENT_ON_KILLED_BY_CREATURE,
  (...args) => OnPlayerKilled(...args)
);

RegisterPlayerEvent(
  PlayerEvents.PLAYER_EVENT_ON_SPELL_CAST,
  (...args) => OnSpellCast(...args)
);

RegisterPlayerEvent(
  PlayerEvents.PLAYER_EVENT_ON_ENTER_COMBAT,
  (...args) => OnEnterCombat(...args)
);

RegisterPlayerEvent(
  PlayerEvents.PLAYER_EVENT_ON_LOGOUT,
  (...args) => OnLogout(...args)
);

RegisterPlayerEvent(
  PlayerEvents.PLAYER_EVENT_ON_COMMAND,
  (...args) => OnCommand(...args)
);

// Register server event for map updates (applies to all maps)
RegisterServerEvent(
  ServerEvents.MAP_EVENT_ON_UPDATE,
  (...args) => OnMapUpdate(...args)
);

print("[Combat Resurrection] Module loaded successfully!");
print(`[Combat Resurrection] Channel time: ${CONFIG.channelTime}s, Range: ${CONFIG.maxRange} yards, Cooldown: ${CONFIG.cooldownSeconds}s`);
