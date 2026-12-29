---
title: Troubleshooting
description: No sound, crackling, a plugin that will not scan, and the other walls people hit in the first hour.
---

## No sound at all

Work along the signal path in order, using the meters to tell you where it stops.

1. **Is the input meter moving when you play?** If not, the guitar is not reaching the app.
   Check the cable, the interface's own input gain, and, most often, that Plectrify is
   listening to the jack your guitar is in: **Settings → Audio → Audio setup…** shows a meter
   for every input, and the one that moves when you play is the one to pick.
2. **Is the master meter moving?** If the input moves and the master does not, something in the
   chain is killing the signal. Bypass modules one at a time from the left; a plugin with a
   wet/dry control at 100% wet and nothing loaded is a classic culprit. Check the **MUTE** pill
   too: the master meter reads after the mute, so a muted output shows nothing there.
3. **Is the master meter moving but you hear nothing?** The problem is past the app: output
   device, output gain, or your interface's monitor knob.

An empty rack is a clean passthrough. If you hear your dry guitar with no modules loaded, the
audio path is fine and the problem is a plugin.

## Crackles, clicks and dropouts

Almost always the buffer size, and almost always under load rather than at idle.

- Raise the buffer one step and test again with your **full** rig, playing hard.
- Watch the engine load in the status bar. If it is near the ceiling, no buffer size will save
  you: the chain is too heavy for the machine and something has to come out of it.
- On Windows, confirm you are actually on **ASIO** and not on a Windows Audio device that
  happens to work.
- Convolution reverbs and high-quality amp-sim oversampling are the two costs that most often
  surprise people. Both usually have a quality setting.

See [audio setup and latency](/docs/audio-setup) for how to choose a buffer properly.

## A plugin does not show up after scanning

- Check you did not hide it: **Settings → Plugins → Hidden** lists what is left out of the drawer.
- Plectrify loads VST3 plugins (`.vst3`) and older plugins shipped as `.dll` files (`.vst`
  bundles on macOS, `.so` on Linux). AU and CLAP plugins are not loaded.
- Check the plugin actually installed to a standard plugin folder for your OS — or add the folder
  it is in under **Settings → Plugins → Folders**.
- 32-bit plugins cannot load into a 64-bit app. The amber count beside **Rescan** on the
  drawer's **Plugins** tab lists which ones were found and why they cannot run; on Windows a
  bridge such as jBridge can load them.
- A Windows `.dll` does not run on Linux without a bridge such as yabridge, and a plugin built for
  Intel Macs only does not load on Apple Silicon.
- Re-run the scan with **Rescan**. Results are cached, so a plugin installed after the last scan
  is not known until you scan again.

## A plugin crashed the scan

The standalone app scans each plugin in a separate helper process, so a plugin that crashes
while being scanned takes only that helper down, not Plectrify. The plugin is skipped on the next
run, and the amber count beside **Rescan** says how many were. This is deliberate: one bad plugin
should not stop you from finding the other forty.

If you have since updated that plugin and want it tried again, open that list and press **Retry**
beside it, or **Retry all**.

Inside a DAW the scan cannot use a helper process, so a crashing plugin can take the DAW down
with it. Scanning once in the standalone app first avoids that: both share the same plugin list.

## A capture does not load

The Captures tab says why when a file does not load.

- **"The file could not be opened."** It was moved or renamed. Press **Rescan**, then load it from its
  new place. A rig that used the old place needs saving again.
- **"…it is damaged."** The file is not a complete NAM capture or WAV file. Download it again.
- **"Gateway was not found."** Install Gateway, then press **Rescan** on the **Plugins** tab. Neural Amp
  Modeler works too.
- A plugin other than those two cannot be given a file this way. Load it in the plugin's own editor.

An impulse response that is not listed may be over 5 MB.

## A plugin's editor looks wrong or half-size

Plugin windows on high-DPI displays are a genuine mess across the whole plugin ecosystem, and some
older plugin frameworks read the display scale exactly once while building their UI. The oldest
`.dll` plugins have no high-DPI support at all and draw at 1:1 on a scaled display. Plectrify
carries fixes for the two common cases: a plugin drawing at half size on a scaled Windows
display, and a plugin drawing into the top-left quarter of its window on a Retina Mac.

If a plugin still misbehaves, closing and reopening its editor window is usually enough. If it is
consistently wrong, it is worth reporting, with the plugin name and version, since the fix
depends on which framework it was built with.

## Getting diagnostics

**Info & stats**, in the sidebar, shows a full environment report under **Diagnostics**: build
provenance, machine, audio device and latency, and the plugin chain, copyable with **Copy**.
Include it when you ask anyone for help.

The report deliberately carries **no rig, scene or module names you typed, and no file paths**.
It describes the machine and the software, not you.
