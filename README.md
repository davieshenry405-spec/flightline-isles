# Flightline — Alder Isles

[Play Flightline online](https://flightline-isles.onrender.com/)

A browser flight simulator with 20 aircraft, nine island airfields and a single public airspace. Built for a hobby project. The aircraft and handling are fictional and the game is for entertainment.

## Handling

Choose **Beginner** or **Advanced** in the hangar. Your browser remembers your choice. Press **L** in flight to switch. Both modes start on the runway unless you choose a different start.

- **Beginner** eases towards level flight and helps with the initial climb.
- **Advanced** gives you manual pitch and bank control. Release the elevator to stop pitching without an automatic return to level flight. Speed, flap position, load and angle of attack affect lift. Airspeed can decay in a climb, and a stall can lower the nose. Pitch and the actual flight path can differ.
- **T** captures the present pitch angle in Advanced mode. You can still override it with the elevator. Release to return to that angle or use **Shift + T** to clear it. This is a simulated pitch reference, different from a physical trim wheel.

## Play

Select a plane with the arrows or open **All aircraft**. Pick a departure, lighting and start. **On runway** is the default. You start on the centreline at idle with the gear down and take-off flaps set. **In flight** lets you try the controls at altitude. **Final approach** starts with flaps and landing gear down.

| Controls | Action |
| --- | --- |
| ↑ / ↓ | Increase or reduce throttle |
| W / S | Pitch up or down |
| A / D | Bank left or right |
| ← / → | Rudder or taxi steering |
| G / F | Gear or cycle flaps |
| Space | Brake or airbrake |
| Hold B | Apply reverse thrust on the ground. Release for idle. |
| Hold Shift | Fine pitch, bank and rudder adjustments |
| L | Switch Beginner / Advanced |
| T / Shift + T | Capture / clear Advanced pitch trim |
| N | Navigation autopilot on or off |
| J | Open the AP panel |
| [ / ] | Decrease or increase selected altitude by 100 ft |
| Shift with [ / ] | Change selected altitude by 1,000 ft |
| Y | Toggle touch controls |
| H | Hold current altitude |
| C | Chase, cockpit or wing view |
| Mouse drag / scroll | Look around or zoom |
| M | Map and select a destination |
| V | Toggle sound |
| P / Esc | Pause and release your seat |

Hold **↑** for full power. When **Rotate** appears, hold **W** until the wheels lift off. Release W, then tap **G** and press **F** twice to retract the gear and flaps. In Beginner mode, a gentle climb continues until roughly 1,200 feet above the field or 65 seconds after take-off, whichever comes first. Tap **S** to level off sooner.

Use short taps to make small corrections. Open the pause menu for persistent low sensitivity or manual attitude control. Airliners and larger transports have a 67° bank limit, executive and light jets 85°, and other light aircraft 90°. The Rook ST, Skylark and Firefly R can roll all the way over and need manual wing levelling.

The cockpit has an attitude indicator, airspeed and altitude tapes, a heading-up navigation display and engine instruments. Use **M** to select the destination for approach guidance. Check **Controls** in the hangar for approach speed tips specific to your aircraft.

For a score, land on a marked runway and brake to a stop. Hold **B** for reverse thrust during rollout. You can combine it with **Space**. Releasing B returns the engines to idle. Aircraft and decorative structures are non-solid. Flight controls use simplified dynamics, including optional automatic levelling and assisted yaw. Best scores stay in your browser.

## Island hopping

Press **M** and choose one of nine airfields. The five new destinations are Brindle Cay, Eastwatch, Lumen Reef, Haven Sound and Solvik.

**H** captures the current altitude in feet above mean sea level. You can steer while altitude hold controls pitch. Pitch input cancels it. Use the AP panel or square brackets to change altitude.

**N** engages navigation, altitude control and automatic cruise power. It checks candidate paths and may climb or continue straight before turning. Set altitude hold first to request a particular cruise altitude. Change destination on the map to replan. The aircraft circles near the destination. Disconnect with N for a manual approach and landing.

Steering or pitching takes over from navigation. The up arrow, down arrow or speed brake returns power control to the pilot. Monitor terrain and airspeed, especially after overriding power or altitude. Terrain clearance and reaching the destination are not guaranteed. This is a game with simplified flight dynamics.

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
