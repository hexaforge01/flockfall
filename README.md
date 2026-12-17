# Flockfall

A 3D game of hidden wolves and watchful shepherds for 2–8 friends on desktop browsers. One player can also practice against a bot. No player accounts are required.

## Play together

1. Enter a nickname and choose **Create Room**. A public room appears in the directory. A private room requires a six-character code or an invite link.
2. Friends choose **Join Room** and select a listing or enter the code. The host starts the game when everyone is in the lobby.
3. Each round, the server shuffles players and assigns half, rounded down, as shepherds. Everyone else is a hidden wolf. With five people, two are shepherds and three are wolves among 16 computer-controlled sheep.
4. The gold marker shows your character. Wolves see a blue ring around fellow wolves and a white ring on a sheep within eating range. The shepherd sees the whole flock without wolf markers.
5. After a round the host can take the group back to the lobby. The next round draws fresh roles.

| Who | Controls | Goal |
| --- | --- | --- |
| Everyone | WASD or arrows to move, Esc for menu | Watch how the flock moves. |
| Shepherd | Q to whistle, F to call the dog, click a sheep to shoot | Catch every wolf before time runs out and while at least one real sheep remains. |
| Wolf | E to eat the nearest sheep in range | Eat the whole flock or keep at least one wolf alive until the clock reaches zero. |

Both teams see the same five-minute countdown. It begins after the three-second start signal, pauses while a player reconnects, and resets each round. If even one wolf survives at 0:00, the whole wolf team wins.

A whistle gathers the flock and recharges in 12 seconds. The dog scatters the sheep and recharges after 15 seconds per shepherd. Shooting a wolf takes 4 seconds to reload. Hitting a real sheep removes it and costs 9 seconds. A wolf can eat once every 7 seconds.

## Local game

Use Node.js 22 or later and a desktop browser with WebGL 2. In this folder run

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
- `game.js` runs the simulation and sends a separate view of the match to each player.
- `public/view.js` draws the animated meadow and characters using Three.js.
- `public/rules.js` contains game balance settings.
- `test/` covers match rules and multiplayer room behavior.

Flockfall uses Three.js and ws under the MIT license. The fonts Lilita One, Fredoka and Nunito are distributed through Fontsource under the SIL Open Font License. The meadow menu illustration was generated for this game with OpenAI's image generation tool.
