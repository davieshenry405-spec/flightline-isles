# Flightline — Alder Isles

[Play Flightline online](https://flightline-isles.onrender.com/)

A browser flight simulator with 20 aircraft, four airfields and a single public airspace. Built for a hobby project. The aircraft and handling are fictional and the game is for entertainment.

## Play

Select a plane with the arrows or open **All aircraft**. Pick a departure, lighting and start. **In flight** lets you try the controls first. **On runway** starts stationary with idle throttle. **Final approach** starts with flaps and landing gear down.

| Controls | Action |
| --- | --- |
| W / S | Increase or reduce throttle |
| ↑ / ↓ | Pitch up or down |
| A / D or ← / → | Bank left or right |
| Q / E | Rudder or taxi steering |
| G / F | Gear or cycle flaps |
| Space | Brake or airbrake |
| H | Hold current altitude |
| C | Chase, cockpit or wing view |
| Mouse drag / scroll | Look around or zoom |
| M | Map and select a destination |
| V | Toggle sound |
| P / Esc | Pause and release your seat |

For your first departure use the Kestrel 4. Hold W to reach full power. Once the rotation prompt appears, hold ↑ briefly to climb. Retract the gear and flaps. Release the controls to level out. Check **Controls** in the hangar for approach speed tips specific to your aircraft.

For a score, land on a marked runway and brake to a stop. Aircraft and decorative structures are non-solid. Flight controls use simplified dynamics, including automatic levelling and assisted yaw. Best scores stay in your browser.

## Build and host

Use Node.js 22 or newer in a fresh directory containing the single source file. The build generates package.json, installs the listed dependencies and bundles the game into one self-contained HTML with its licences.

```sh
node flightline.cjs build
node flightline.cjs
```

Open http://localhost:10000 in two tabs and choose **Public sky** on each to test. The server uses PORT when supplied. The /health route reports capacity and current occupancy. A Render web service can use the first command as its build command and the second as its start command. Use one instance. Public repository URL deployments require a manual redeploy after code changes.

## Shared flight

Public play connects to /airspace on the host using WebSockets. The server relays pilot positions at up to 10 Hz to nearby planes, with lower rates at longer distances. A room holds 20 concurrent pilots. Callsigns are generated per session, and all positions are client-reported. The server stops its relay timer when empty. On the Render free tier, server restarts and wake-up delays are possible. Monitor outbound traffic in Render, as the monthly free allowance is limited.

A downloaded Flightline.html works offline in a WebGL 2 browser. The standalone file and sandboxed embeds use solo mode. Open the web service directly for multiplayer.

## Credits

Three.js and ws are MIT-licensed. Manrope and Barlow Condensed are distributed under the SIL Open Font License. Client dependency notices are included in the generated HTML.
