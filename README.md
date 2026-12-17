# Trash Panda Defense

Mobile-first Phaser 3 + TypeScript + Vite game. Defend your trash can from raccoons!

## Run it

```powershell
npm install      # first time only
npm run dev      # starts the dev server; edits reload automatically
```

Open the **Local** URL Vite prints (http://localhost:5173) on your PC.

### On your phone

1. Phone and PC on the **same Wi-Fi**.
2. Open the **Network** URL Vite prints (e.g. `http://192.168.1.42:5173`) in the phone's browser.
3. If it doesn't load: Windows Firewall probably blocked Node. Allow "Node.js JavaScript Runtime"
   on **Private** networks (Windows Security → Firewall → Allow an app), and make sure your Wi-Fi
   is set to a *Private* network in Windows settings.

### Other commands

```powershell
npm run typecheck   # check for TypeScript errors
npm run build       # production build into /dist (what Capacitor will wrap later)
npm run preview     # serve the production build
```

## Where things live

| Want to change…                         | Look in                         |
|----------------------------------------|---------------------------------|
| Any gameplay number (HP, speed, prices)| `src/config/balance.ts`         |
| Art files (original SVGs, no credit needed) | `public/art/`              |
| Which art/sound file each key loads    | `src/assets/AssetLoader.ts`     |
| Icon + text side by side               | `src/ui/IconText.ts`            |
| Areas (unlocks, best wave per area)    | `src/systems/Areas.ts` + `AREAS` in `balance.ts` |
| Area backgrounds (drawn in code)       | `src/ui/AreaBackgrounds.ts`     |
| Area picker on the main menu           | `src/ui/AreaPicker.ts`          |
| Marshmallows (balance, revive, crates) | `src/systems/Marshmallows.ts` + `BALANCE.marshmallows` |
| Real-money purchases (stub for now)    | `src/services/PurchaseService.ts` |
| Marshmallow store screen               | `src/scenes/StoreScene.ts`      |
| Move House (prestige) and perks        | `src/systems/Prestige.ts` + `BALANCE.prestige`, `src/scenes/HouseScene.ts` |
| Daily streak and quests                | `src/systems/Dailies.ts` + `BALANCE.dailies`, `src/scenes/DailyScene.ts` |
| Sound effect recipes                   | `src/assets/SynthSounds.ts`     |
| Background music (notes)               | `src/assets/MusicTracks.ts`     |
| Music playback / on-off                | `src/services/MusicService.ts`  |
| Defenses (slingshot, sprinkler, dog)   | `src/entities/defenses/`        |
| Settings & Pause screens               | `src/scenes/SettingsScene.ts`, `PauseScene.ts` |
| Saving (swap to Capacitor Preferences) | `src/services/SaveManager.ts`   |
| Ads (swap in AdMob)                    | `src/services/AdService.ts`     |
| Raccoon behaviour                      | `src/entities/Raccoon.ts`       |
| Bonk effects / screen shake            | `src/systems/EffectsSystem.ts`  |
