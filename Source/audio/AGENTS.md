# AGENTS.md — `Source/audio/`

Guidance for AI coding agents working in this folder. It continues the root
[AGENTS.md](../../AGENTS.md), which keeps a short summary of this slice and the
rules that hold everywhere; the reasoning lives here.

## Noise gate

`NoiseGate` (`Source/audio/NoiseGate.h`, owned by the router) — the built-in
noise gate, last thing in the router: after input gain and after both meters,
before the first module. It is a **downward expander on the clean guitar
signal**, where a pedalboard puts a gate and for the same reason: the gap
between a played note and the pickup's hum is widest before the amp's
compression pulls the two together, and whatever the amp sim then amplifies
has already been quietened. A peak detector (instant attack, 20 ms decay)
because the IN meter the threshold is set against is a peak meter; opens at
the threshold, closes only after sitting 6 dB under it for the whole hold.
What closed *means* is the **shape**: soft and firm are expander slopes (2
and 4 dB of attenuation per dB below the close threshold), easing a dying
note out at a multiple of its own decay; hard is the classic gate, straight
to the floor. The floor is the **range** (10–70 dB), which is also how far
the gain has to climb when opening and so the main thing that decides
whether the opening clicks. Gain moves at the user's attack and release,
both in constant dB per second over the range; switching it off has its own
30 ms ramp back to unity whatever the attack says, and switching it on over
silence closes at the release rate like any other close. The first version fixed attack at 0.5 ms and
the slope at 6 and was heard as cutting off and switching on abruptly —
which is why all three are controls now. Threshold, shape, attack, hold,
release and range are the controls (`noiseGate*` on `StatusState`, mirrored
in `ui/src/lib/engine/noiseGate.ts` — keep its ranges and the shape codec in
step with the header); hysteresis and the detector are fixed. Persisted in
`audio_settings.xml` and the plugin's
host-saved document alike; offered by both hosts, so no capability gates it.
It sits after the meters on purpose: the IN meter shows what the gate hears,
and auto-standby keeps watching the real input rather than a gate closed over
it. The page's GATE pill beside the IN meter is the mute pill's mirror — click
for on/off, hover for the slideout — and doubles as the lamp: bright while
open, dimmed while closed, so a silent rig can be told from a dead cable.
The slideout has the same Simple/Expert switch as the looper and metronome
(`noiseGateViewMode`): Simple is on/off and the threshold, which is the
whole job on most rigs; Expert reveals shape, attack, hold, release and
range behind the shared slide reveal.
`Plectrify.NoiseGate` pins the behaviour against synthetic signals.

## The IN and OUT meters

`LevelMeter` (`Source/audio/LevelMeter.h`, fork addition, ported from the Gain
Stage Meter plugin) sits in the router after input gain and in the output node
after everything else. It reads peak, 300 ms RMS, 3-second average and
3-second LUFS, and says whether the signal is stereo. `PlectrifyEngine` sends
each on the status tick as one string (`inputMeter`, `outputMeter`), which
`decodeMeter` in `ui/src/lib/engine/levelMeter.ts` reads: change the two
together. Held levels live in the page and are never saved.

- Stereo detection changes only how many bars are drawn. LUFS always counts
  both channels, or it would jump by 3 LU when a stereo effect is switched on.
- IN is read before the noise gate, and OUT after the limiter, so in the
  standalone OUT cannot reach 0 dBFS: the LIMIT pill is the sign there.
- `read()` resets the peak, so each meter has one reader.

`Plectrify.LevelMeter` pins it against synthetic signals.

## Output level and the mute

`OutputLevelProcessor` (same header) — fixed final node: master gain, meter,
and **four independent mute reasons** (MIDI tuner, rig load, standby, the
user's own mute), each its own atomic so none clears another's. The user's
mute is the one reason the page owns outright (`StatusState.outputMuted`), and
it is transient — no session starts muted. The `MUTE` pill is always on the
bar, amber while muted; its MIDI learn (`outputMute`) lives in a slideout above
it, built like the tuner's. That footswitch is ungated in both directions — a
panic control that a modal could swallow is not one.

## Module levels, auto level and the output limiter

Every slot carries a **level stage** (`ModuleLevelProcessor`,
`Source/audio/ModuleLevel.h`) wired directly behind its plugin in every chain
`rebuildConnections` builds — serial, before a split, inside a lane. It
applies the module's **trim** (`Slot::trimDb`, −24 to +12 dB, ramped, saved
with the rig as `trimDb` and absent at 0) and meters what the module puts out
after it: a `LevelMeter`, the same as the IN and OUT meters', and an
over-full-scale flag, reported on the status tick as one string (`moduleLevels`,
`"id,<meter>,clip;…"` — the payload stays scalar-only). Each reading names its module: keyed by slot order it was only
good for one rack revision, and a dragged trim bumps the revision faster than
the page sees it, so the page dropped most readings and the meter stuttered. The stage
is a node of its own rather than gain inside the plugin's node so a missing or
bypassed module still has one: a bypassed or missing module's stage passes at
unity (`syncLevelNode`), so switching a module off never leaves its trim
behind on the signal. Setting a trim is an atomic and needs no suspension.

**Auto level** measures and the page decides. `startLevelCapture` arms a
shared `LevelCaptureGate`; from then on the input router marks each block as
played or not (its input peak over −40 dBFS) and every capture point — the
router after the noise gate, each level stage *before* its trim, the output
before the master gain — accumulates peak and RMS only over played blocks, so
the capture waits for the guitar however long that takes and silence never
drags an average down. A new generation resets every point lock-free.
`levelCaptureSeconds` on the status tick counts the playing; the page reads
the figures with `readLevelCapture` → `levelCaptureRead`. The rules that turn
them into trims and an output level are pure TypeScript
(`ui/src/lib/engine/autoLevel.ts`, pinned by its tests): walk the chain in
signal order and carry each change forward. Each of the two passes has one
fixed rule (`levelModeFor`) — no modes, no loudness choice:

- The **automatic pass**, armed by the page's controller
  (`ui/src/features/levels/`) after any change to the chain's modules or
  routing — never after a knob, a bypass or a rig load (a saved rig carries
  its own trims) — **only turns down a module that goes over full scale**
  (`hot`). Adding a pedal must not move a sound the player already set. It
  can be switched off (`AppSettings.autoLevel`, off by default).
- A click on the status bar's **LEVEL RIG** pill **gain-stages** the whole rig
  (`stage`):
  every module is set afresh from its plugin's own output, one that comes out
  quieter than it goes in is raised to unity, and one that adds level keeps
  its push until its peaks pass −6 dBFS, where it is brought down to that
  mark but never below unity. There is deliberately no "every module at
  unity" rule: it was LEVEL's first version, and it took the push out of every
  boost in front of an amp, so a levelled rig sounded different rather than
  just even.

Both then aim the output gain at one fixed playing level (−23 dBFS RMS)
without pushing the loudest peak more than 2 dB into the limiter, apply
everything in one `setModuleTrims` and offer one Undo. Every module it moved shows
the change beside its trim while the marker glides to its new place
(`changes`); Undo does the same in reverse.

**The card's meter** (`ModuleMeter.svelte`) sits below the controls of a card
that has any, three knobs wide, which sets those cards' minimum width. A card
without controls floats it above itself: on hover, during a drag, on every such
card at once (`AppSettings.moduleLevelBars`, off by default), and while a
capture listens and for 3 s after one is applied (`levelsShown`). Pointing at
the meter or clicking the CLIP badge opens its numbers and Hold
(`ModuleMeterPanel`, in `<body>` because the rack clips). Each module's highest
peak and held levels are the page's (`ModuleMeters`) and last for the session.

Card meters do not glide between readings (`LevelTrack`'s `smooth` is for the
status bar): gliding on 12 cards took the page from about 35% to 95% of a core
under software rendering, and without it the figure is about 39%.

Those two switches are auto level's only preferences, and they live in the
LEVEL pill's hover slideout (`LevelPanel`, built like the mute's), not in
Settings and not on the pill's click: they are set once, while levelling the
rig is what a player reaches for, so the click levels. The label is that verb,
LEVEL RIG, and a small tag after it is auto level's state — AUTO in the
accent, or a muted OFF — while the pill itself stays the idle grey, since auto
level is on by default and a pill tinted all evening stops being read. While a
capture runs the pill turns accent, says KEEP PLAYING… and a click cancels it.
The look was chosen from five variations; a pill that only said LEVEL with a
lit dot did not tell players what it did or what state it was in.

The **output limiter** (`OutputLimiter`, in `OutputLevelProcessor` after the
gain and mute ramp, before the meter) is a linked-stereo brickwall at −1 dBFS
with instant attack and a 150 ms release, no lookahead and so no latency. It
first turns non-finite samples into silence, so a plugin that emits NaN cannot
take the interface with it. Standalone only (`HostCapabilities.outputLimiter`):
in a DAW the track's own processing comes after Plectrify. Its gain reduction
rides the status tick as `limiterReductionDb` for the bar's LIMIT pill. Tests
that drive the output to full scale on purpose turn it off
(`setLimiterAvailable(false)`).
