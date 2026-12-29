<!-- NAME: this fork's own name isn't settled. When it is, change the heading and the first sentence. -->

# Plectrify (p-stevenson's fork)

A personal, modified version of [Plectrify](https://github.com/60cycle/plectrify) by
[60 Cycle](https://github.com/60cycle): a free guitar rig that runs your own amp sims and effects
like a pedalboard, without a DAW.

<img src="Assets/screenshot-rack.png" alt="The rack: an overdrive into two parallel amps, then a reverb. Each card has a picture, its own knobs and a level meter." width="100%">

This fork is for playing and practising with plugins you already own. It takes out the built-in
downloads and adds more to see and control on each card. I maintain it for my own use, mainly on
Windows, and anyone is welcome to build it.

For ready-made installers, support or the original experience, use the
[original Plectrify](https://github.com/60cycle/plectrify). It is a separate project, and its
installers don't include anything listed below as different.

## What's different here

**Added**

- **A picture for each card**, so two copies of one plugin can look different.
- **Your own words on a switch**, such as Jazz and Rock instead of Off and On.
- **Colour themes**: nine dark themes, an accent colour, your own themes, and rounded or square
  cards. The splash screen follows the theme.
- **A Captures tab** that browses your NAM captures and cabinet impulse responses, and loads them
  into Gateway or Neural Amp Modeler with a double-click.
- **Better meters**: peak, average and loudness (LUFS) for IN, OUT and every module, with **Hold**
  to match the level of two sounds.

**Removed**

- TONE3000, the Packages panel and the bundled plugin. You install your own plugins and choose them
  from the drawer.
- In-app updates. The app says when the original has a new release, but never installs it.

[CHANGELOG.md](CHANGELOG.md) has the full list, with the pull request behind each change.

<table>
  <tr>
    <td width="50%"><img src="Assets/screenshot-themes.png" alt="The same rack in the Nord theme with square cards"></td>
    <td width="50%"><img src="Assets/screenshot-captures.png" alt="The Captures tab open in the drawer, with a capture loaded into the highlighted card"></td>
  </tr>
  <tr>
    <td>The Nord theme with square cards</td>
    <td>Browsing NAM captures</td>
  </tr>
</table>

<sub>The screenshots use made-up plugins and drawn pictures. Your own cards show your plugins.</sub>

## What it does

These come from the original, and work the same here:

- **Your plugins, in any order.** Drag modules into a chain, then reorder, bypass or swap them.
- **Two amps at once.** Split the chain into parallel lanes, each with volume, pan, mute and solo.
- **Only the controls you use.** Map the knobs you reach for onto the card, and save them with the
  tone as a patch.
- **Rigs, scenes and setlists.** Save whole chains and switch between them, from a footswitch if you
  like. The last session comes back when you reopen the app.
- **Practice tools.** A tuner, a metronome, a looper and links to jam tracks.
- **A plugin version** that runs the same rig inside a DAW.

It needs no account and collects no usage data. When it starts, it asks GitHub whether the original
has a new release.

## Build it

There is no installer for this fork, so you build it from the source.

**You need**

- [Git](https://git-scm.com), [Node.js](https://nodejs.org) 24 and [pnpm](https://pnpm.io)
- **Windows 11:** Visual Studio 2022 or newer, with the *Desktop development with C++* workload
- **macOS 13.3 or newer, Apple Silicon:** Xcode Command Line Tools and CMake
- **Linux, x86-64:** see [CONTRIBUTING.md](CONTRIBUTING.md#prerequisites)

**Get it and run it**

```sh
git clone -b safe-local-build https://github.com/p-stevenson/plectrify.git
cd plectrify
pnpm install
pnpm app
```

The first build takes longest, because it downloads and compiles everything. After that, `pnpm app`
rebuilds only what changed and opens the app.

| To                                          | Run                                |
| ------------------------------------------- | ---------------------------------- |
| Build and open it                           | `pnpm app`                         |
| Run every check, then open it               | `pnpm app --dist`                  |
| Make an optimised build                     | `pnpm app --dist --config Release` |
| Rebuild from scratch if a build goes wrong  | `pnpm app --clean`                 |

To use it inside a DAW, see [In your DAW](site/src/routes/docs/in-your-daw/+page.md).

> [!TIP]
> If PowerShell says that running scripts is disabled, type `pnpm.cmd` instead of `pnpm`.

> [!NOTE]
> This fork uses the same settings folder as the original, so your rigs and patches appear in both.
> Make a backup (**Settings → Backup**) before switching between them.

## First five minutes

1. Pick your audio interface in the setup that opens. On Windows, choose its ASIO driver for the
   lowest latency.
2. Play a few notes, so it can find the input your guitar is in.
3. Drag an amp sim from the drawer into the rack. Press **Rescan** if a plugin is missing.
4. Switch to **Edit** and map the knobs you want on the card.
5. Save the rig, and play.

## Help pages

| Setting up | Building a sound | Playing | Looking after it |
| --- | --- | --- | --- |
| [Getting started](site/src/routes/docs/getting-started/+page.md) | [Modules, chains and rigs](site/src/routes/docs/rigs/+page.md) | [Levels, tuner and mute](site/src/routes/docs/levels/+page.md) | [Backing up](site/src/routes/docs/backup/+page.md) |
| [Audio setup and latency](site/src/routes/docs/audio-setup/+page.md) | [Knobs, patches and captures](site/src/routes/docs/patches/+page.md) | [Scenes, songs and setlists](site/src/routes/docs/scenes-and-songs/+page.md) | [Troubleshooting](site/src/routes/docs/troubleshooting/+page.md) |
| [Running it on Windows](site/src/routes/docs/opening-on-windows/+page.md) | [Appearance and themes](site/src/routes/docs/appearance/+page.md) | [MIDI control](site/src/routes/docs/midi/+page.md) | |
| [In your DAW](site/src/routes/docs/in-your-daw/+page.md) | | [Looper and metronome](site/src/routes/docs/looper-and-metronome/+page.md) | |
| | | [Jam tracks](site/src/routes/docs/jam-tracks/+page.md) | |

Links between help pages don't work on GitHub, so come back to this table to change page. To read
them as a website, run `pnpm --dir site install` once, then `pnpm --dir site dev`, and open
<http://localhost:5173/docs>. The site at plectrify.com describes the original.

## Problems and questions

Please don't report a problem with this fork to 60 Cycle, unless the original has it too. In that
case, use the [original's issues](https://github.com/60cycle/plectrify/issues).

## For developers

The app is a JUCE 8 (C++17) plugin host, with its whole interface a Svelte 5 web app inside it.

- [CONTRIBUTING.md](CONTRIBUTING.md): build, run and test from source
- [AGENTS.md](AGENTS.md): architecture and repository layout in depth

## Credit and licence

Plectrify is made by [60 Cycle](https://github.com/60cycle), © 2026 60 Cycle. The design, the audio
engine and most of the code here are their work.

Modified by [p-stevenson](https://github.com/p-stevenson) since December 2026. The changes are listed
in [CHANGELOG.md](CHANGELOG.md). 60 Cycle doesn't make, endorse or support this fork.

Both versions are free software under the [GNU Affero General Public License, version 3](LICENSE),
and come with no warranty. Other people's work included here is credited in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

VST and ASIO are registered trademarks of Steinberg Media Technologies GmbH. This project is not
affiliated with or endorsed by Steinberg.
