/** @noSelfInFile **/
/** @ts-expect-error */
let aio: AIO = {};

print("[Combat Rez Client] File loaded on server");

if (!aio.AddAddon()) {

print("[Combat Rez Client] Executing client-side code");

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

// Helper function to create unique IDs for frames
const id = (name: string): string => `CombatRez_${name}`;

// ============================================================================
// CONFIGURATION
// ============================================================================

const UI_CONFIG = {
  buttonWidth: 150,
  buttonHeight: 40,
  progressBarWidth: 250,
  progressBarHeight: 25,
  yOffset: 200,  // Distance from bottom of screen
  updateInterval: 0.1,  // Update every 0.1 seconds
};

// ============================================================================
// STATE
// ============================================================================

let rezButton: WoWAPI.Frame | null = null;
let progressBar: WoWAPI.Frame | null = null;
let progressBarFill: WoWAPI.Texture | null = null;
let progressBarText: WoWAPI.FontString | null = null;
let updateFrame: WoWAPI.Frame | null = null;
let loadedPopup: WoWAPI.Frame | null = null;

let isResurrecting = false;
let resurrectProgress = 0;
let nearbyDeadPlayer: string | null = null;

// ============================================================================
// UI CREATION
// ============================================================================

/**
 * Create the revive button
 */
function CreateReviveButton(): void {
  if (rezButton) return;

  // @ts-ignore
  rezButton = CreateFrame("Button", id("ReviveButton"), UIParent, "UIPanelButtonTemplate");
  rezButton.SetSize(UI_CONFIG.buttonWidth, UI_CONFIG.buttonHeight);
  rezButton.SetPoint("BOTTOM", UIParent, "BOTTOM", 0, UI_CONFIG.yOffset);
  
  // Add a glowing background to make it more visible
  // @ts-ignore
  const glow = rezButton.CreateTexture(null, "BACKGROUND");
  glow.SetAllPoints(rezButton);
  // @ts-ignore
  glow.SetTexture(0.2, 1, 0.2, 0.3);  // Green glow
  
  // @ts-ignore
  rezButton.SetText("Revive Player");
  
  // @ts-ignore
  rezButton.SetScript("OnClick", () => {
    if (nearbyDeadPlayer) {
      // Send message to server to start resurrection
      aio.Handle("CombatRez", "StartResurrection", nearbyDeadPlayer);
      print(`[Combat Rez] Attempting to revive ${nearbyDeadPlayer}`);
    }
  });
  
  // @ts-ignore
  rezButton.SetScript("OnEnter", () => {
    if (nearbyDeadPlayer) {
      // @ts-ignore
      GameTooltip.SetOwner(rezButton, "ANCHOR_TOP");
      // @ts-ignore
      GameTooltip.SetText(`Click to revive ${nearbyDeadPlayer}`, 1, 1, 1);
      // @ts-ignore
      GameTooltip.AddLine("Stay still during channeling", 0.8, 0.8, 0.8);
      // @ts-ignore
      GameTooltip.Show();
    }
  });
  
  // @ts-ignore
  rezButton.SetScript("OnLeave", () => {
    // @ts-ignore
    GameTooltip.Hide();
  });
  
  rezButton.Hide();
}

/**
 * Create the progress bar
 */
function CreateProgressBar(): void {
  if (progressBar) return;

  // Main frame
  // @ts-ignore
  progressBar = CreateFrame("Frame", id("ProgressBar"), UIParent);
  progressBar.SetSize(UI_CONFIG.progressBarWidth, UI_CONFIG.progressBarHeight);
  progressBar.SetPoint("BOTTOM", UIParent, "BOTTOM", 0, UI_CONFIG.yOffset + 50);
  
  // Background - dark
  // @ts-ignore
  const bg = progressBar.CreateTexture(null, "BACKGROUND");
  bg.SetAllPoints(progressBar);
  // @ts-ignore
  bg.SetTexture(0.1, 0.1, 0.1, 0.9);
  
  // Border - thin green outline
  // @ts-ignore
  const borderTop = progressBar.CreateTexture(null, "BORDER");
  borderTop.SetPoint("TOPLEFT", progressBar, "TOPLEFT");
  borderTop.SetPoint("TOPRIGHT", progressBar, "TOPRIGHT");
  borderTop.SetHeight(1);
  // @ts-ignore
  borderTop.SetTexture(0.2, 1, 0.2, 1);
  
  // @ts-ignore
  const borderBottom = progressBar.CreateTexture(null, "BORDER");
  borderBottom.SetPoint("BOTTOMLEFT", progressBar, "BOTTOMLEFT");
  borderBottom.SetPoint("BOTTOMRIGHT", progressBar, "BOTTOMRIGHT");
  borderBottom.SetHeight(1);
  // @ts-ignore
  borderBottom.SetTexture(0.2, 1, 0.2, 1);
  
  // Fill (progress indicator)
  // @ts-ignore
  progressBarFill = progressBar.CreateTexture(null, "ARTWORK");
  progressBarFill.SetPoint("LEFT", progressBar, "LEFT", 1, 0);
  progressBarFill.SetSize(UI_CONFIG.progressBarWidth - 2, UI_CONFIG.progressBarHeight - 2);
  // @ts-ignore
  progressBarFill.SetTexture(0.2, 0.8, 0.3, 0.9);  // Bright green
  progressBarFill.SetWidth(0);  // Start at 0 width
  
  // Text
  // @ts-ignore
  progressBarText = progressBar.CreateFontString(null, "OVERLAY", "GameFontNormal");
  progressBarText.SetPoint("CENTER", progressBar, "CENTER", 0, 0);
  progressBarText.SetText("Resurrecting... 0%");
  progressBarText.SetTextColor(1, 1, 1);
  
  progressBar.Hide();
}

/**
 * Create the update frame for checking nearby dead players
 */
function CreateUpdateFrame(): void {
  if (updateFrame) return;

  // @ts-ignore
  updateFrame = CreateFrame("Frame", id("UpdateFrame"));
  
  let elapsed = 0;
  // @ts-ignore
  updateFrame.SetScript("OnUpdate", (self: any, delta: number) => {
    elapsed += delta;
    
    if (elapsed < UI_CONFIG.updateInterval) {
      return;
    }
    
    elapsed = 0;
    
    // Only check for nearby dead players if not currently resurrecting
    if (!isResurrecting) {
      CheckForNearbyDeadPlayers();
    }
  });
}

// ============================================================================
// LOGIC FUNCTIONS
// ============================================================================

/**
 * Check if there are any dead players nearby
 */
function CheckForNearbyDeadPlayers(): void {
  // @ts-ignore - WoW 3.3.5 API
  const numRaidMembers = GetNumRaidMembers();
  // @ts-ignore - WoW 3.3.5 API
  const numPartyMembers = GetNumPartyMembers();
  
  const isInRaid = numRaidMembers > 0;
  const numGroupMembers = isInRaid ? numRaidMembers : numPartyMembers;
  
  if (numGroupMembers === 0) {
    HideReviveButton();
    return;
  }
  
  let foundDeadPlayer = false;
  
  // Check raid/party members
  for (let i = 1; i <= numGroupMembers; i++) {
    const unit = (isInRaid ? `raid${i}` : `party${i}`) as WoWAPI.UnitId;
    
    if (UnitExists(unit) === 1) {
      const health = UnitHealth(unit);
      
      // Check if unit is dead (health == 0)
      // Note: In WoW 3.3.5, we can't easily check if they're a ghost client-side
      // The server will validate if resurrection is possible
      if (health === 0) {
        // @ts-ignore - CheckInteractDistance not in type declarations
        const distance = CheckInteractDistance(unit, 3);  // 3 = 10 yards, close enough for our 5 yard check
        
        if (distance) {
          const name = UnitName(unit);
          ShowReviveButton(name);
          foundDeadPlayer = true;
          break;
        }
      }
    }
  }
  
  if (!foundDeadPlayer) {
    HideReviveButton();
  }
}

/**
 * Show the revive button
 */
function ShowReviveButton(playerName: string): void {
  if (!rezButton) return;
  
  nearbyDeadPlayer = playerName;
  // @ts-ignore
  rezButton.SetText(`Revive ${playerName}`);
  rezButton.Show();
  print(`[Combat Rez] Button shown for ${playerName} at bottom center (200px up)`);
}

/**
 * Hide the revive button
 */
function HideReviveButton(): void {
  if (!rezButton) return;
  
  nearbyDeadPlayer = null;
  rezButton.Hide();
}

/**
 * Start showing resurrection progress
 */
function StartResurrectionUI(targetName: string): void {
  isResurrecting = true;
  resurrectProgress = 0;
  
  // Hide button, show progress bar
  HideReviveButton();
  
  if (progressBar) {
    progressBar.Show();
  }
  
  UpdateProgressBar(0, targetName);
}

/**
 * Update the progress bar
 */
function UpdateProgressBar(progress: number, targetName: string): void {
  if (!progressBar || !progressBarFill || !progressBarText) return;
  
  resurrectProgress = progress;
  
  // Update fill width
  const maxWidth = UI_CONFIG.progressBarWidth - 4;
  const fillWidth = maxWidth * (progress / 100);
  progressBarFill.SetWidth(fillWidth);
  
  // Update text
  progressBarText.SetText(`Resurrecting ${targetName}... ${Math.floor(progress)}%`);
}

/**
 * Complete resurrection UI
 */
function CompleteResurrectionUI(success: boolean, message: string): void {
  isResurrecting = false;
  resurrectProgress = 0;
  
  if (progressBar) {
    progressBar.Hide();
  }
  
  // Show message
  if (message) {
    // @ts-ignore
    print(message);
  }
  
  // Play sound
  if (success) {
    // @ts-ignore
    PlaySound(12867);  // Success sound
  } else {
    // @ts-ignore
    PlaySound(847);  // Error sound
  }
}

/**
 * Interrupt resurrection UI
 */
function InterruptResurrectionUI(reason: string): void {
  CompleteResurrectionUI(false, `Resurrection interrupted: ${reason}`);
}

// ============================================================================
// INITIALIZATION
// ============================================================================

/**
 * Create a simple popup to confirm the client loaded
 */
function ShowLoadedPopup(): void {
  // Create popup if it doesn't exist
  if (!loadedPopup) {
    // @ts-ignore
    loadedPopup = CreateFrame("Frame", id("LoadedPopup"), UIParent);
    loadedPopup.SetSize(300, 120);
    loadedPopup.SetPoint("CENTER", UIParent, "CENTER", 0, 0);
  
    // Make it movable
    // @ts-ignore
    loadedPopup.SetMovable(true);
    // @ts-ignore
    loadedPopup.EnableMouse(true);
    // @ts-ignore
    loadedPopup.RegisterForDrag("LeftButton");
    // @ts-ignore
    loadedPopup.SetScript("OnDragStart", function(self: any) { self.StartMoving(); });
    // @ts-ignore
    loadedPopup.SetScript("OnDragStop", function(self: any) { self.StopMovingOrSizing(); });
    
    // Background - use solid color texture
    // @ts-ignore
    const bg = loadedPopup.CreateTexture(null, "BACKGROUND");
    bg.SetAllPoints(loadedPopup);
    // @ts-ignore
    bg.SetTexture(0.05, 0.05, 0.05, 0.95);  // Dark gray, almost opaque
    
    // Border frame for a cleaner look
    // @ts-ignore
    const topBorder = loadedPopup.CreateTexture(null, "BORDER");
    topBorder.SetPoint("TOPLEFT", loadedPopup, "TOPLEFT", 0, 0);
    topBorder.SetPoint("TOPRIGHT", loadedPopup, "TOPRIGHT", 0, 0);
    topBorder.SetHeight(2);
    // @ts-ignore
    topBorder.SetTexture(0.2, 1, 0.2, 1);  // Green border
    
    // Title text
    // @ts-ignore
    const title = loadedPopup.CreateFontString(null, "OVERLAY", "GameFontNormalLarge");
    title.SetPoint("TOP", loadedPopup, "TOP", 0, -15);
    title.SetText("Combat Resurrection");
    title.SetTextColor(0.2, 1, 0.2);
    
    // Message text
    // @ts-ignore
    const message = loadedPopup.CreateFontString(null, "OVERLAY", "GameFontNormal");
    message.SetPoint("CENTER", loadedPopup, "CENTER", 0, 5);
    message.SetText("Client UI Loaded Successfully!");
    message.SetTextColor(1, 1, 1);
    
    // Info text
    // @ts-ignore
    const info = loadedPopup.CreateFontString(null, "OVERLAY", "GameFontNormalSmall");
    info.SetPoint("TOP", message, "BOTTOM", 0, -10);
    info.SetText("Type /testrez to test the UI");
    info.SetTextColor(0.8, 0.8, 0.8);
    
    // Close button
    // @ts-ignore
    const closeBtn = CreateFrame("Button", null, loadedPopup, "UIPanelButtonTemplate");
    closeBtn.SetSize(80, 25);
    closeBtn.SetPoint("BOTTOM", loadedPopup, "BOTTOM", 0, 10);
    // @ts-ignore
    closeBtn.SetText("Close");
    // @ts-ignore
    closeBtn.SetScript("OnClick", () => {
      if (loadedPopup) loadedPopup.Hide();
    });
  }
  
  // Show the popup
  if (loadedPopup) {
    loadedPopup.Show();
  }
}

/**
 * Initialize the Combat Rez UI
 */
function InitializeCombatRezUI(): void {
  print("[Combat Rez UI] InitializeCombatRezUI called!");
  
  CreateReviveButton();
  print("[Combat Rez UI] Revive button created");
  
  CreateProgressBar();
  print("[Combat Rez UI] Progress bar created");
  
  CreateUpdateFrame();
  print("[Combat Rez UI] Update frame created - checking for dead players every 0.1s");
  
  print("[Combat Rez UI] Loaded successfully!");
  print("[Combat Rez UI] Button will appear when near a dead party/raid member");
  print("[Combat Rez UI] Type '/testrez button' to manually show the button");
  
  // Show popup confirmation
  ShowLoadedPopup();
  print("[Combat Rez UI] Popup shown");
}

/**
 * Test command to manually trigger UI elements
 */
function RegisterTestCommands(): void {
  // @ts-ignore
  _G["SLASH_COMBATREZTEST1"] = "/testrez";
  // @ts-ignore
  _G["SLASH_COMBATREZTEST2"] = "/reztest";
  
  // @ts-ignore
  _G.SlashCmdList["COMBATREZTEST"] = function(msg: string) {
    const args = msg.toLowerCase().split(" ");
    const cmd = args[0];
    
    if (cmd === "popup") {
      // Show the loaded popup
      ShowLoadedPopup();
      print("[Combat Rez UI] Popup shown.");
    } else if (cmd === "button" || cmd === "") {
      // Show the button with a test name
      ShowReviveButton("TestPlayer");
      print("[Combat Rez UI] Button shown. Click to test.");
    } else if (cmd === "progress") {
      // Show progress bar
      StartResurrectionUI("TestPlayer");
      
      // Simulate progress
      let progress = 0;
      const interval = 0.5; // Update every 0.5 seconds
      // @ts-ignore
      const ticker = CreateFrame("Frame", id("TestTicker"));
      let elapsed = 0;
      
      // @ts-ignore
      ticker.SetScript("OnUpdate", function(self: any, delta: number) {
        elapsed += delta;
        
        if (elapsed >= interval) {
          elapsed = 0;
          progress += 10;
          
          if (progress <= 100) {
            UpdateProgressBar(progress, "TestPlayer");
          } else {
            // @ts-ignore
            ticker.SetScript("OnUpdate", null);
            CompleteResurrectionUI(true, "Test resurrection complete!");
          }
        }
      });
    } else if (cmd === "interrupt") {
      // Test interruption
      InterruptResurrectionUI("Test interruption");
    } else if (cmd === "hide") {
      // Hide everything
      HideReviveButton();
      if (progressBar) {
        progressBar.Hide();
      }
      print("[Combat Rez UI] UI hidden.");
    } else {
      print("[Combat Rez UI] Commands:");
      print("  /testrez popup - Show info popup");
      print("  /testrez button - Show revive button");
      print("  /testrez progress - Simulate full resurrection");
      print("  /testrez interrupt - Test interruption");
      print("  /testrez hide - Hide all UI");
    }
  };
  
  print("[Combat Rez UI] Slash commands registered: /testrez or /reztest");
}

// Register AIO handlers
const CombatRezHandlers = aio.AddHandlers("CombatRez", {
  /**
   * Server tells client to start showing resurrection progress
   */
  OnResurrectionStarted: (player: any, targetName: string) => {
    StartResurrectionUI(targetName);
  },
  
  /**
   * Server sends progress updates
   */
  OnResurrectionProgress: (player: any, progress: number, targetName: string) => {
    UpdateProgressBar(progress, targetName);
  },
  
  /**
   * Server tells client resurrection completed
   */
  OnResurrectionComplete: (player: any, success: boolean, message: string) => {
    CompleteResurrectionUI(success, message);
  },
  
  /**
   * Server tells client resurrection was interrupted
   */
  OnResurrectionInterrupted: (player: any, reason: string) => {
    InterruptResurrectionUI(reason);
  },
});

// Initialize on load
// @ts-ignore
const initFrame = CreateFrame("Frame", id("InitFrame"));
// @ts-ignore
InitializeCombatRezUI();
RegisterTestCommands();



initFrame.Show();

}
