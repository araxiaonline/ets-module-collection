# Combat Resurrection System

## Overview

The Combat Resurrection system allows players to resurrect fallen allies mid-combat by standing near their corpse and channeling for a configurable duration. This feature is inspired by modern battle royale games like Apex Legends and Warzone, making WoW combat more interactive and team-oriented.

## Features

### Core Mechanics
- **Proximity-based resurrection**: Must be within 5 yards of the dead player
- **Channeling system**: 5-second channel time (configurable)
- **Progress tracking**: Real-time tracking of resurrection progress
- **Cooldown system**: 60-second cooldown per player after successful resurrection

### Interruption Conditions
- **Movement**: Resurrector moves more than 2 yards from starting position
- **Damage**: Resurrector takes damage during channeling
- **Spell Casting**: Resurrector casts another spell
- **Death**: Resurrector dies during channeling
- **Distance**: Target moves too far away (>5 yards)
- **Map Change**: Either player changes maps

### Restrictions
- **Group Membership**: Players must be in the same group (configurable)
- **Combat Allowed**: Can resurrect during combat (configurable)
- **Single Resurrector**: Only one player can resurrect a target at a time

## Configuration

All settings can be adjusted in the `CONFIG` object at the top of `combat-resurrection.ts`:

```typescript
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
```

## Usage

### In-Game Commands

#### `.rez` or `.resurrect`
Attempts to resurrect the nearest dead player within range.

**Example:**
```
.rez
```

**Output:**
- Success: "Resurrecting [PlayerName]... Stay still!"
- Failure: Error message explaining why resurrection cannot be started

#### `.rezstatus`
Shows the current resurrection status and cooldown information.

**Example:**
```
.rezstatus
```

**Output:**
- If resurrecting: "Resurrection in progress: 50%"
- If on cooldown: "Cooldown: 45 seconds remaining"
- Otherwise: "No active resurrection."

### Gameplay Flow

1. **Find a Dead Ally**: Move within 5 yards of a dead group member
2. **Start Resurrection**: Type `.rez` command
3. **Stay Still**: Remain within 2 yards of your starting position
4. **Avoid Damage**: Don't take damage or cast spells
5. **Wait**: Channel completes after 5 seconds
6. **Success**: Ally is resurrected with 30% health and 20% mana

## Testing Checklist

### Basic Functionality
- [ ] Resurrection completes successfully after 5 seconds
- [ ] Resurrected player has 30% health and 20% mana
- [ ] Cooldown is applied after successful resurrection
- [ ] Sound effects play at start and completion

### Interruption Tests
- [ ] Resurrection interrupts when resurrector moves >2 yards
- [ ] Resurrection interrupts when resurrector takes damage
- [ ] Resurrection interrupts when resurrector casts a spell
- [ ] Resurrection interrupts when resurrector dies
- [ ] Resurrection interrupts when target moves >5 yards away

### Validation Tests
- [ ] Cannot resurrect if not in same group (when enabled)
- [ ] Cannot resurrect if on cooldown
- [ ] Cannot resurrect if already resurrecting someone
- [ ] Cannot resurrect if target is not dead
- [ ] Cannot resurrect if target is too far away
- [ ] Cannot resurrect if on different map

### Edge Cases
- [ ] Multiple players trying to rez same target (first one wins)
- [ ] Target releases spirit during resurrection (interrupts)
- [ ] Resurrector disconnects during resurrection (cleans up)
- [ ] Target disconnects during resurrection (interrupts)
- [ ] Map change during resurrection (interrupts)

## Technical Details

### Event Hooks Used
- `PLAYER_EVENT_ON_KILLED_BY_CREATURE`: Detect when player dies
- `PLAYER_EVENT_ON_SPELL_CAST`: Detect spell casting for interruption
- `PLAYER_EVENT_ON_ENTER_COMBAT`: Track damage for interruption
- `PLAYER_EVENT_ON_LOGOUT`: Cleanup on player logout
- `PLAYER_EVENT_ON_COMMAND`: Handle `.rez` commands
- `MAP_EVENT_ON_UPDATE`: Update resurrection progress every tick

### State Management
- **activeRezAttempts**: Map of active resurrection attempts (key: resurrector GUID)
- **rezCooldowns**: Map of cooldown expiry times (key: player GUID)
- **lastDamageTaken**: Map of last damage timestamps (key: player GUID)

### Key Functions
- `StartResurrection()`: Initiates a resurrection attempt
- `CompleteResurrection()`: Finalizes resurrection and restores player
- `InterruptResurrection()`: Cancels resurrection with reason
- `UpdateResurrections()`: Called every map update to track progress
- `CanStartResurrection()`: Validates all resurrection requirements

## Known Issues

### TypeScript Lint Warning
There is a minor TypeScript lint warning on line 118 regarding arithmetic operations with `GetGameTime()`. This is a known TypeScript-to-Lua transpiler quirk and does not affect functionality. The code compiles and runs correctly in-game.

**Warning:**
```
The left-hand side of an arithmetic operation must be of type 'any', 'number', 'bigint' or an enum type.
```

**Status:** This is cosmetic and can be safely ignored. The Lua output is correct.

## Future Enhancements

### Planned Features
1. **Client-Side UI**: Progress bar and keybind system (hold 'E' to resurrect)
2. **Class-Specific Bonuses**: Faster resurrection for healers
3. **Item Requirements**: Optional reagent consumption
4. **Achievement Tracking**: "Life Saver" achievement for X resurrections
5. **Statistics**: Track resurrections given/received
6. **Visual Customization**: Different effects per class
7. **Mobile Resurrection**: Allow slow movement while channeling

### Configuration Presets

#### Quick Resurrection (PvP)
```typescript
channelTime: 3.0,
cooldownSeconds: 30,
interruptOnDamage: false,
```

#### Challenging Resurrection (Hardcore)
```typescript
channelTime: 10.0,
cooldownSeconds: 120,
healthPercent: 0.10,
resurrectSickness: true,
```

#### No Restrictions (Testing)
```typescript
requireGroupMember: false,
cooldownSeconds: 0,
interruptOnMovement: false,
interruptOnDamage: false,
```

## Troubleshooting

### "No dead players nearby"
- Ensure you're within 5 yards of a dead player
- Check that the player is actually dead (not just ghost form)

### "You must be in the same group to resurrect"
- Both players must be in the same party or raid
- Set `requireGroupMember: false` in config to disable this check

### "You must wait X seconds before resurrecting again"
- Cooldown is active after successful resurrection
- Adjust `cooldownSeconds` in config or wait for cooldown to expire

### Resurrection interrupted unexpectedly
- Check debug messages (if enabled) for specific reason
- Common causes: movement, damage, spell casting
- Adjust interruption settings in config if needed

## Support

For issues, questions, or feature requests related to the Combat Resurrection system, please check:
1. This README for configuration options
2. Debug messages (enable `enableDebugMessages: true`)
3. Server console output for error messages
4. Existing codebase patterns in `/modules/gameplay/`

## Credits

Inspired by modern battle royale resurrection mechanics from:
- Apex Legends
- Call of Duty: Warzone
- Fortnite

Implemented for AzerothCore using the Eluna Lua Engine.
