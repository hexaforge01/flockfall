# Flockfall

A 3D game of hidden wolves and watchful shepherds for 2–8 friends in desktop and smartphone browsers. Play offline with 1–7 bots, or practice against a single bot in an online room. No player accounts are required.

## Play offline

Open [Flockfall](https://flockfall.onrender.com/) while connected and wait for **Offline ready**. After that, you can open the same address in the same browser profile with no connection. Clearing site data removes the downloaded game. An offline match runs in the tab and ends if you close it.

Select **Play Offline**, choose a map, use **−** or **+** to pick 1–7 bots, and choose **Easy**, **Normal**, or **Hard**. You and the bots draw roles automatically, separately from the flock of ordinary sheep. Difficulty changes the pace of the hunt, how often wolves mimic sheep and how reliably shepherds act on clues. Open **Round Settings** to change the flock size, shooting radius, round duration and cooldowns. Open the game menu or press **Esc** to pause offline. Online rounds continue while the menu is open.

## Maps

| Map | Terrain |
| --- | --- |
| Meadow | Open grass with a clear view of the whole flock |
| Winter | Snow-covered boulders among ice patches and pines |
| Farm | Hay bales, a barn and rows of crops |
| Moon | Crystal outcrops, craters and a lunar landing site |

Choose a map before each game. The online host controls the selection. Everyone in the lobby can see it, and public rooms list their current map. Boulders, hay bales and crystals block movement. Ice and craters are decorative.

## Play together

1. Enter a nickname and choose **Create Room**. A public room appears in the directory. A private room requires a six-character code or an invite link.
2. Friends choose **Join Room** and select a listing or enter the code. The host starts the game when everyone is in the lobby.
3. Each round, the game randomly assigns about 30% of players to be shepherds and the other 70% to be hidden wolves. It rounds to the nearest whole shepherd, with a minimum of one. Groups of 2–4 have one shepherd and groups of 5–8 have two. Bots count toward the split. Ordinary sheep do not.
4. The gold marker shows your character. Wolves see a blue ring around fellow wolves and a white ring on a sheep within eating range. The shepherd sees the whole flock without wolf markers.
5. After a round the host can take the group back to the lobby. The next round draws fresh roles.

## Controls

| Role | Phone | Computer |
| --- | --- | --- |
| Everyone | Drag the left joystick in any direction. Move it a little to walk slowly. Open the menu with the three lines. | Move with WASD or the arrow keys. Press Esc for the menu. |
| Shepherd | Tap the whistle to gather the flock or the dog to scatter it. Tap a sheep inside the dashed ring to shoot. | Press E to whistle or F to call the dog. Click a sheep inside the dashed ring to shoot. |
| Wolf | Get close to a sheep and tap the fangs to bite. | Get close and press E to bite. |

You can steer with one thumb and use an ability with the other. The shaded part of an ability icon shows the cooldown. In portrait, the camera turns so the field runs vertically. Dragging up always moves toward the top of the screen.

The dashed ring follows your shepherd and shows the shooting radius for the round. A target's center must be on or inside the ring. It dims while you reload. Trying to shoot beyond the ring costs no reload time. Bot shepherds have the same range.

Shepherds win by catching every wolf before time runs out while at least one real sheep remains. Wolves win by eating the whole flock or keeping at least one wolf alive until the clock reaches zero.

## Round Settings

In a public or private lobby, open **Round Settings**. The host can change the round time, number of sheep, shooting radius and cooldowns, then select **Save Settings**. Other players can view the saved settings. To reset them, choose **Restore defaults** and then **Save Settings**.

For **Real sheep**, type a number or use **−** and **+** to set a fixed count. Changing it leaves the player roles and bot count alone. Check **Auto** to start with 12 sheep for one wolf and add two sheep per additional wolf. The lobby shows the resulting count beside the sheep icon.

| Setting | Default | Allowed range |
| --- | --- | --- |
| Round time | 5:00 | 0:30 to 30:00 |
| Real sheep | Auto | 1–32 or Auto |
| Shooting radius | 3.5 units | 1.5–6 units in steps of 0.5 |
| Whistle | 12 seconds | 1–900 seconds |
| Call dog | 15 seconds | 1–900 seconds |
| Reload after hitting a wolf | 4 seconds | 1–900 seconds |
| Reload after hitting a sheep | 9 seconds | 1–900 seconds |
| Wolf bite | 7 seconds | 1–900 seconds |

Settings apply to this room, including solo practice. They stay locked during the round and carry over to rematches until the host changes them. The shepherds have individual cooldowns. Only one flock call can be active at a time. Each call lasts five seconds or until its cooldown expires, whichever comes first.

Both teams see the same countdown. It begins after the three-second start signal, pauses while a player reconnects, and resets each round. If even one wolf survives at 0:00, the whole wolf team wins.

## Local game

Use Node.js 22 or later and a browser with WebGL 2. In this folder run

```sh
npm ci
npm test
npm start
```

Open [localhost](http://localhost:3000) in two tabs to try a match. For devices on the same network, use the host computer’s LAN address and port 3000. Guests need a reachable server address as well as the room code.

## Hosting

Run a single Node web service with WebSocket support. Build with `npm ci` and run `npm start`. The server listens on `0.0.0.0` using `PORT`, with `/health` for readiness and `/play` for WebSockets. The server serves all fonts, artwork and JavaScript locally.

Rooms live in one server process. A disconnected player has 30 seconds to return in the same tab. A match pauses during that grace period. Restarting or redeploying the process clears active rooms. Use one instance unless you add shared room storage and routing.

## Project

- `server.js` handles hosting, lobby membership, random roles and reconnections.
- `game.js` runs the shared simulation and creates a separate view of the match for each player.
- `public/solo.js` runs the simulation locally. `public/sw.js` caches game files for offline use on HTTPS or localhost.
- `public/scenery.js` builds the three new 3D environments.
- `public/view.js` draws the animated meadow and characters using Three.js. Slow devices reuse cached views of the same 3D models.
- `public/controls.js` handles the joystick and portrait movement.
- `public/motion.js` predicts local movement between server updates and smooths the rest of the flock. The server decides the final positions and action results.
- `public/rules.js` contains game balance settings.
- `test/` covers match rules and multiplayer room behavior.

Flockfall uses Three.js and ws under the MIT license. The fonts Lilita One, Fredoka and Nunito are distributed through Fontsource under the SIL Open Font License. The meadow menu illustration was generated for this game with OpenAI's image generation tool.
