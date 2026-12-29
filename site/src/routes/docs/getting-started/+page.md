---
title: Getting started
description: Build Plectrify, choose an audio device, scan your plugins and get a sound out of it. About five minutes, most of it waiting for the plugin scan.
---

## 1. Build it

This fork has no installer: you build it from its source, which takes four commands. The
[README](https://github.com/p-stevenson/plectrify#build-it) lists what to install first and the
commands to run. `pnpm app` builds Plectrify and opens it, and is also how you open it next time.

On Windows, Smart App Control can block an app you built yourself. See
[Running it on Windows](/docs/opening-on-windows).

To use the same rig on a track inside your DAW, build the plug-in as well: see
[In your DAW](/docs/in-your-daw).

Plectrify is a host, not a plugin collection: you bring the amp sims and effects, and it runs
them. Install your plugins as you would for any DAW, and choose them from the drawer.

When the original project has a new release, a notice in the corner says so and links to its
release notes. This fork never downloads or installs an update itself.

## 2. Choose an audio device

The first launch picks a device for you: ASIO where your interface offers it on Windows, and a
buffer size that plays rather than crackles. Then a short **setup** asks the three things it cannot
work out by itself:

1. **Select your interface**: the driver and the device your guitar is plugged into. On Windows,
   choose **ASIO** if your interface offers it; it is the difference between a rig you can play
   and one you can only hear, and the setup says so if a better driver is there. On macOS,
   CoreAudio is already the native low-latency path. On Linux, choose JACK: on a PipeWire desktop
   Plectrify finds PipeWire's JACK by itself, and ALSA is the fallback that silences every other
   application while the app runs.
2. **Plug in and play**: you do not have to know which jack your guitar is in. Play a few notes,
   and the meter that moves is your jack; Plectrify picks it and the rig comes alive as you play.
   Click another row to choose a different one.
3. **Set the latency**: pick a buffer size while you play. Smaller is faster, but can crackle.

Every step can be skipped, and you can run it again any time from **Settings → Audio → Audio
setup…**. **Advanced audio…**, under it, opens the full device dialog for everything else.

The guitar input is copied to both sides of the rack, because a guitar is mono, so you get sound
in both ears from a single jack.

If you are not sure what to pick, [audio setup and latency](/docs/audio-setup) goes through it
properly.

## 3. Find your plugins

The first launch also scans the standard plugin folders for your OS, so the plugins you already
have are waiting in the module drawer. Plectrify caches what it found: after installing something
new, press **Rescan** on the drawer's **Plugins** tab. Plugins that live somewhere else — an
installer that chose its own folder, a collection you keep on another drive — are found once you
add that folder under **Settings → Plugins → Folders**; the folder is scanned as soon as it is
added.

The scan survives a plugin that crashes on load: the offender is skipped and listed, and the
amber count beside **Rescan** opens that list. Plectrify loads VST3 plugins (`.vst3`) and older
plugins shipped as single `.dll` files (`.vst` bundles on macOS, `.so` on Linux). AU and CLAP
plugins are not loaded.

Everything the scan finds is offered in the drawer, drum machines included. To leave one out,
open **Settings → Plugins** and drag it from the drawer onto **Hidden**. That list is also how to
bring it back; a rescan does not, and a rig or patch that uses a hidden plugin keeps working.

The first time you open a plugin's editor, Plectrify takes a picture of it for the drawer, so
the plugin is easier to spot next time; the drawer shows it whole, whatever its shape. Hover it for
a larger view. To take or retake the
picture, choose an image file for a plugin whose editor cannot be captured, or remove it, hover
the plugin in the drawer and click its picture button. **Settings → Plugins → Pictures** takes
the missing pictures in one go: each plugin opens in its own window for a couple of seconds.

Modules in the rack show the same picture beside their controls. **Settings → Appearance → Rack pictures** shows or hides
them on every module, and **Picture** in a module's menu overrides that for that one module.

## 4. Add your first module

A **module** is one hosted plugin sitting in one slot of the rack. Drag a plugin or a patch from
the drawer into the rack and it appears in the chain; add more and they run left to right,
exactly like pedals on a board.

```
GUITAR IN  →  [ overdrive ]  →  [ amp sim ]  →  [ reverb ]  →  OUT
```

A sensible first chain is an amp sim on its own. Open its own editor window from the module
card, dial in a sound you like, and play.

> **No sound?** Check the master meter in the status bar. If it is moving, the problem is
> downstream: output device or volume. If it is not, the problem is upstream: input channel or
> input gain. [Troubleshooting](/docs/troubleshooting) has the rest.

## 5. Quieten the hum

Single coils hum and high-gain amps hiss. The **GATE** pill beside the IN meter switches on a
noise gate that sits before the first module, where a pedal gate would go. Hover the pill for its
settings: set the threshold just above where the IN meter settles when you are not playing.
**Shape** is how it closes: soft and firm ease a dying note out, hard cuts like a classic gate. If
it cuts off too abruptly, soften the shape, lengthen the release or shallow the range; if it
clicks when a note starts, lengthen the attack. The pill is bright while the gate is open and dims
while it is closed, so a silent rig is not a mystery.

## 6. Tune up

The tuner lives in the status bar and taps the input directly, so it works no matter what the
rack is doing: you do not have to bypass anything to use it. [Levels, the tuner and
mute](/docs/levels) has the rest of the status bar.

## 7. Save it

Two different things are worth saving, and they are not the same thing:

- A **rig** is the whole chain: every module, the order, the routing, each plugin's complete
  state. Save it under a name and recall it later. See [modules, chains and rigs](/docs/rigs).
- A **patch** is one module's knob layout plus that plugin's tone, saved so you can drop it onto
  any module running the same plugin. See [knobs and patches](/docs/patches).

You do not have to remember to save the thing you are working on: the working rack autosaves and
comes back at the next launch.
