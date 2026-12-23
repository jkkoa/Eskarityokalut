# Eskarityökalut — Product & Technical Plan

> **Status:** Planning only (no application code built yet).  
> **Target devices:** Classroom iPads (landscape & portrait) and 65" Clevertouch interactive board.  
> **Reference sibling project:** [`jkkoa/Eskaripelit`](https://github.com/jkkoa/Eskaripelit)

---

## 1. Philosophy & Digital Justification Filter

Every tool in this hub must justify being digital. A feature belongs here only if it clearly beats physical classroom tools on at least one of:

1. **Dynamic real-time state** that paper or plastic cannot provide (proportional full-room countdown, live acoustic volume feedback, unbiased physics spin).
2. **Whole-room visibility** on a 65" Clevertouch without hauling bulky props.
3. **In-the-moment speed** for multi-step logistics (balanced pairs/teams excluding absent children, switching between number/letter/custom wheels in one tap).
4. **Zero ads, zero clutter, zero accounts** — calm, distraction-free UI built specifically for 6–7-year-olds.

### Explicitly Out of Scope (Better Left Physical)
- **Full-day visual schedule (`Päiväjärjestys`)** and **standalone First–Then (`Ensin–Sitten`) / transition cards:** Already laminated and permanently visible in the room without occupying an iPad or board.
- **Behavior / star / token charts:** Weak evidence for extrinsic point systems and risks public comparison.
- **Attendance / mood check-in boards:** Physical magnet boards work better during drop-off and avoid unnecessary personal-data tracking.
- **Multi-widget classroom dashboards (Classroomscreen clones):** Too much simultaneous visual clutter and extraneous cognitive load for preschool children.

---

## 2. Shared Visual Language & Architecture

Mirror the proven architecture and visual craft of `Eskaripelit`, adapted for **fast teacher utility** rather than child-locked station games:

- **Stack:** Zero-build static offline PWA (`index.html`, `manifest.json`, atomic SHA-256 cached `sw.js`, `.nojekyll`, hosted on GitHub Pages). Zero third-party CDNs or runtime network dependencies.
- **Visual system (`shared/palette.css`):**
  - Flat paper-cutout style: faint cool page (`#F1F6F7`), pure white cards (`#FFFFFF`), zero paper tint or grain.
  - Interactive tap surfaces in soft blue (`--tap: #CFDFE3`, `--edge: #6C8C96`); deep petrol teal ink (`#215A60`).
  - Core accents: Petrol (`#215A60`), Leaf Green (`#2E8450` / `#3CA366`), Sunny Yellow (`#FFC928`), Coral (`#F15346`), Mist (`#C7D6D8`), plus `Eskaripelit`'s soft pastel loop tints for wheel wedges.
  - Self-hosted SIL Andika (`EskariReader`) typography.
  - Color-vision-deficiency (CVD) safe states (position + shape/icon reinforce color).
  - Zero raw hex colors or raw CSS durations outside `shared/palette.css`.
  - Character-free frameless Hub: clean square white tiles directly on the pale page, each with one crisp two-color graphic and the tool name underneath. Zero mascots, zero emojis.
- **Classroom touch & hardware hygiene:**
  - Ghost-click shield, resting-palm tolerance, iOS gesture prevention (`touch-action: none`).
  - Dual-viewport scaling for iPad (portrait + landscape) and 65" Clevertouch (`@media (min-width: 1400px)`).
  - **Screen Wake Lock** (`navigator.wakeLock`) while a timer or noise meter is active so the screen never dims or sleeps mid-activity.
  - **Accidental-tap protection:** Subtle hold-to-reset or corner lock so children passing the Clevertouch cannot accidentally stop a running timer or clear a list.
- **Audio (`shared/audio.js`):**
  - Lightweight synthesized Web Audio API sounds only (soft marimba chimes, crisp wooden wheel ticks, playful challenge effects). Zero external audio files, zero TTS or recorded voice packs.
- **Privacy (`tietosuoja`) & Storage:**
  - 100% local execution. Zero analytics, zero backend, zero cloud sync, zero audio recording.
  - `localStorage` stores only device-local teacher preferences, per-device microphone thresholds, and (in `Arpoja`) optional **first names only** on dedicated classroom iPads/Clevertouch, with a 1-tap `Tyhjennä lista` clear button.
  - Daily absent toggles (`Poissa tänään`) live in `sessionStorage` so everyone resets to present automatically the next day.

---

## 3. Tool Specifications

### Tool 1: `Ajastin` (Time Timer + Playful `Haaste` Mode)

Two 1-tap modes tailored to two distinct real-world preschool scenarios — no transition picture cards or extra setup bloat.

#### Mode A: `Ajastin` (Time Timer Clone — Anticipating Transitions)
- **Evidence & rationale:** Proportional visual countdowns make abstract duration concrete for 6-year-olds, helping reduce pre-task anxiety and restlessness during transitions (e.g., Hallez & Vallier, 2025; single-case Time Timer waiting/transition literature). Keeping the visual calm and uncluttered avoids the extraneous cognitive load and distraction caused by over-animated countdown apps.
- **Design:**
  - Large proportional disappearing disk (Petrol/Sage shifting calmly to warm Ochre in the final stretch — never alarming flashing red).
  - 1-tap duration presets (`3 / 5 / 10 / 15 / 20 min`) plus direct drag/tap adjustment on the dial.
  - Optional toggle for numeric `MM:SS` readout (useful for teachers, hideable when pure spatial time is preferred).
  - Soft marimba chime at `0:00` (mutable).
  - Pause/resume and accidental-tap guard on reset.

#### Mode B: `Haaste` (Beat-the-Timer Motivator — Dressing & Cleanup)
- **Evidence & rationale:** Cooperative "beat the buzzer" countdown challenges have strong preschool evidence for cutting transition/cleanup dawdling (e.g., Wurtele & Drabman, 1984, cutting cleanup time from 11.6 min to 4.3 min across a full school year without external prizes).
- **Solving the bomb-timer reward paradox:** With standard bomb timers, children often love watching the explosion, which accidentally rewards dawdling until `0:00`. Our design flips the incentive:
  - A prominent **`Valmis!`** button sits on screen during the countdown.
  - **Beating the timer (tap `Valmis!` before `0:00`):** Triggers the big playful payoff + shows remaining time (e.g., `Ehdittiin! 0:42 jäljellä`).
  - **Running out of time (`0:00`):** Triggers a funny, low-key, non-startling anti-climax (zero loud blast, zero shaming for slower dressers).
- **Fast presets:** Short challenge durations (`1 / 2 / 3 / 5 min`) + custom adjustment.
- **Candidate playful themes (to confirm before build):**
  1. **Pommi (Flipped Payoff):** A spark burns down the fuse. `Valmis!` snuffs the fuse and pops a cheerful confetti/star burst + chime; `0:00` lets out a tiny anticlimactic *"pfffft..."* smoke puff (a dud).
  2. **Raketti (Rocket Launch):** Countdown charges the launchpad. `Valmis!` launches the rocket cleanly into a starry sky; `0:00` gives a tiny smoke cough and gentle sideways flop.
  - *Option:* Ship both `Pommi` and `Raketti` behind a simple 2-icon switch so the mechanic stays fresh across the school year.

---

### Tool 2: `Äänimittari` (Traffic-Light Visual Noise Meter)

#### Evidence & Rationale
- Controlled classroom trials (e.g., van Tonder et al., 2016; *Frontiers in Psychology*, 2023) show real-time visual acoustic feedback reduces average room noise and significantly cuts time spent above 70 dBA.
- Background noise directly impairs speech perception and phonological processing in 6-year-olds and drives teacher vocal fatigue via the Lombard effect.
- Visual feedback is most effective when mapped onto color language the children already practice.

#### Fixed Classroom Voice Model
Matches the group's existing traffic-light voice vocabulary so colors never change meaning:
- **Vihreä (`#3CA366`):** Whisper / quiet voice (`Kuiskaus / Hiljainen ääni`)
- **Keltainen (`#FFC928`):** Normal indoor talk (`Normaali puheääni`)
- **Punainen (`#F15346`):** Too loud / outdoor voice (`Liian kova / Ulkoääni`)

#### Key Features & Guardrails
- **Target Ceiling Toggle (`Tavoite`):** Teacher selects **`Vihreä`** (quiet tasks, story) or **`Keltainen`** (normal talk, play, meals). A clear visual indicator highlights the active target lens while the live traffic light shows the room's actual voice level.
- **Anti-scream-bait signal processing:**
  - Request microphone with `autoGainControl: false`, `noiseSuppression: false`, and `echoCancellation: false` so browser DSP does not compress loud rooms or boost silence.
  - ~1.5–2.0 s rolling RMS average with hysteresis (requires sustained loudness before stepping up, preventing false spikes from a dropped pencil or cough and removing the "yell to make balls bounce" temptation).
- **Honest per-device calibration:**
  - Skip misleading uncalibrated "dB" readouts.
  - Provide a tucked calibration drawer with a live smoothed level bar and two draggable threshold markers (**Green -> Yellow** and **Yellow -> Red**), saved per device in `localStorage`.
- **CVD-safe & non-punitive presentation:**
  - Classic vertical 3-light traffic light housing so position + subtle icon + color reinforce one another.
  - Silent by default; optional gentle throttled marimba note (at most once every 15–20 s) if sustained above target.
  - 100% local `AnalyserNode` amplitude processing — zero recording, zero audio buffering beyond the current frame.

---

### Tool 3: `Arpoja` (`Onnenpyörä` + `Parit` & `Ryhmät`)

#### Digital Justification
Wooden name sticks (`nimitikut`) are hard to beat for basic single-turn draws, but a clean wheel + group generator earns its place when it also handles **balanced pairs and teams**, **instant daily absent filtering**, and **reusable number, letter, and custom wheels** visible across the room on a 65" Clevertouch.

#### Built-in & Saved Lists (1-Tap Switcher)
1. **`Nimet` (Class First Names):**
   - Stored locally on the device (`localStorage`, first names only).
   - Quick teacher edit drawer (paste one name per line, add/remove, 1-tap `Tyhjennä lista`).
   - 1-tap **`Poissa tänään`** gray-out toggles (stored only in `sessionStorage` so absent children are excluded from the wheel, pairs, and teams for today and reset automatically next session).
2. **`Numerot`:**
   - Instant presets (`1–6`, `1–10`, `1–20`) plus custom `min–max` range (useful for stations, ThinkMath warmups, movement counts).
3. **`Kirjaimet`:**
   - Instant Finnish presets: `A–Ö`, `Vokaalit` (`A E I O U Y Ä Ö`), `Konsonantit`, or selectable custom letter subsets (aligned with KÄTS letter progression).
4. **`Omat listat`:**
   - Create and save local custom wheels (e.g., station tasks, gym movements, songs, discussion prompts).

#### Modes
- **`Pyörä` (Wheel of Fortune — all list types):**
  - Tap **`Pyöräytä`** or flick the wheel directly.
  - Crisp ~2.5–3.5 s deceleration (exciting without dragging out circle time).
  - Soft wooden/marimba tick on each wedge boundary.
  - Unbiased uniform random selection (using `crypto.getRandomValues` when available) determining the landing wedge before physics animation.
  - Readable radial SIL Andika labels on soft `Eskaripelit` pastel wedges, scaling cleanly up to ~22 items on iPad and 65" Clevertouch.
  - Optional **`Kaikki vuorollaan`** toggle: removes or grays out each picked item for the current round until `Nollaa kierros` is tapped.
- **`Parit` (Pairs — `Nimet` list):**
  - Instant random pairs from present children (cleanly forms one trio on odd counts).
  - **Discreet tap-to-swap:** Tapping two names quietly swaps them so the teacher can adjust any pairing on the spot without ever storing sensitive pairing/behavior rules.
- **`Ryhmät` (Teams — `Nimet` list):**
  - Choose `2 / 3 / 4 / 5` balanced teams (or target group size), using only present children, with the same discreet tap-to-swap adjustment and 1-tap reshuffle.

---

## 4. Proposed Directory Structure

```text
Eskarityokalut/
├── .nojekyll
├── README.md
├── PLAN.md
├── index.html              # Frameless 3-tile Hub + iframe/stage shell
├── manifest.json           # PWA manifest
├── sw.js                   # Atomic content-hashed offline Service Worker
├── fonts/                  # Self-hosted SIL Andika (regular + bold woff2)
├── icons/                  # PWA icons (180, 192, 512, maskable, SVG favicon)
├── shared/
│   ├── palette.css         # Single source of truth (tokens, colors, radii, motion)
│   ├── style.css           # Base layout, touch hygiene, Clevertouch scaling
│   ├── ui.js               # Pointer hygiene, ghost-click shield, wake lock, storage
│   ├── audio.js            # Synthesized Web Audio chimes, ticks, challenge sounds
│   └── hub-icons.js        # Clean 2-color SVG hub icons
├── tools/
│   ├── ajastin/            # Time Timer + Haaste mode
│   ├── aanimittari/        # Traffic-light acoustic voice meter
│   └── arpoja/             # Wheel of Fortune + Pairs/Teams + built-in lists
└── scripts/
    ├── sw-hash.mjs         # Content-hash generator for sw.js
    ├── sync-sw-cache.mjs   # Updates sw.js precache manifest
    └── check-ui.mjs        # Automated UI/token/SW-hash/randomness fairness checks
```

---

## 5. Implementation Phases

1. **Phase 1 — Core Shell & Design System:** Set up `shared/palette.css`, `shared/style.css`, `shared/ui.js`, `shared/audio.js`, SIL Andika fonts, PWA icons/manifest/SW scripts, and the frameless 3-tile Hub (`index.html`).
2. **Phase 2 — `Ajastin`:** Build the proportional Time Timer mode and the playful `Haaste` mode (`Valmis!` flipped-payoff mechanic + Wake Lock + accidental-tap guard).
3. **Phase 3 — `Äänimittari`:** Build the Web Audio RMS + hysteresis engine (`autoGainControl: false`), fixed Green/Yellow/Red traffic light with target ceiling toggle, and per-device calibration drawer.
4. **Phase 4 — `Arpoja`:** Build the Canvas/SVG wheel physics + unbiased RNG, `Nimet` local storage + session absent toggles, `Parit` / `Ryhmät` with tap-to-swap, and built-in `Numerot` / `Kirjaimet` / `Omat listat` presets.
5. **Phase 5 — Verification & Offline Polish:** Add automated fairness + token + SW-hash checks (`scripts/check-ui.mjs`), test on iPad (portrait & landscape) and 65" Clevertouch (including microphone calibration and Safari Wake Lock), and enable GitHub Pages.

---

## 6. Open Decisions Before Phase 1 Starts

1. **`Haaste` timer themes:** Include both **Pommi** (flipped payoff) and **Raketti**, or pick just one?
2. **Clevertouch microphone:** Does your Clevertouch have a usable built-in mic, or will `Äänimittari` run primarily on the classroom iPads?
3. **Repository / hub name:** Keep `Eskarityökalut` (`Eskarityokalut`) or rename before building?
