# Changelog

How this fork differs from the [original Plectrify](https://github.com/60cycle/plectrify).
It starts from upstream commit `2546c40`, which is what `main` holds. The fork's own work is on
`safe-local-build`.

**Adding an entry:** put one line under Added, Changed or Removed, newest first, in the same pull
request as the change. Say what is different for the person using the app, and link the pull
request. Always list removals. Leave out refactors, tests and changes merged from upstream.

## Added

- **Knob settings.** A gear button in a card's Controls editor sets what a knob reads (the plugin's
  own text, dB, %, 0–10 or your own range), its decimals, unit and step size. Click a knob's number
  to type a value. ([#17](https://github.com/p-stevenson/plectrify/pull/17))
- **The last touched card is highlighted** with a border in the accent colour. When it can play
  captures, it is the card a double-clicked capture loads into.
  ([#11](https://github.com/p-stevenson/plectrify/pull/11))
- **Browsing NAM captures.** A Captures tab in the drawer lists the `.nam` captures and cabinet
  impulse responses (`.wav`) in folders you add. Double-click one to load it into Gateway or Neural
  Amp Modeler, or drag it onto a card or into a gap.
  ([#11](https://github.com/p-stevenson/plectrify/pull/11))
- **Clearing unused card pictures.** Deleting a rig or patch moves the card pictures only it used
  to the Recycle Bin, and a button in Settings → Appearance clears the rest.
  ([#10](https://github.com/p-stevenson/plectrify/pull/10))
- **Colour themes.** Nine dark themes, an accent colour, custom themes, and rounded or square
  cards, in Settings → Appearance. ([#4](https://github.com/p-stevenson/plectrify/pull/4))
- **Switch text.** A mapped switch can show your own words for each position, such as Jazz and
  Rock. ([#2](https://github.com/p-stevenson/plectrify/pull/2))
- **A picture per card.** A camera button gives one module card its own picture, saved with rigs
  and patches and included in backups. Dragging a patch into the rack brings its picture too.
  ([#1](https://github.com/p-stevenson/plectrify/pull/1),
  [#10](https://github.com/p-stevenson/plectrify/pull/10))

## Changed

- **Knobs always show their value**, with a ring around them for how far they are turned. The ring
  fills from zero on knobs that have one, such as dB. Cards with knobs are a little taller.
  ([#17](https://github.com/p-stevenson/plectrify/pull/17))
- Knobs and meters show the plugin's unit, such as dB or %, when its text leaves it out.
  ([#17](https://github.com/p-stevenson/plectrify/pull/17))
- **The splash screen follows the theme.** Its background, pick and lettering use the colours of the
  theme and accent you had on when you last closed the app, instead of always black and mint.
  ([#15](https://github.com/p-stevenson/plectrify/pull/15))
- **A level meter on every card with knobs.** It sits below the knobs and switches with the module's
  trim on it, where the level bar used to appear only when you pointed at a card, and shows what the
  IN and OUT meters do: peak, average and loudness, one or two bars, and Hold for that module alone.
  Narrow cards are now three knobs wide to fit it. Cards without knobs still show it when you point
  at them. ([#13](https://github.com/p-stevenson/plectrify/pull/13))
- **The IN and OUT meters show more.** They show average level as well as peak, with a mark for the
  3-second average, and OUT splits into two bars when the sound is stereo. Point at either meter for
  the numbers, including loudness (LUFS), and Hold, which shows how far levels move from the ones
  you held and can be set to a footswitch. The gain in dB is listed there too, instead of in its own
  tooltip. ([#12](https://github.com/p-stevenson/plectrify/pull/12))
- Medium, large and extra large drawer tiles grow to fill the row.
  ([#6](https://github.com/p-stevenson/plectrify/pull/6))
- The drawer uses the rack's background colour, and its tiles have a card-like shadow.
  ([#5](https://github.com/p-stevenson/plectrify/pull/5))
- Rounded corners are tighter: 10px on cards (was 16px) and 8px on drawer tiles (was 12px).
  ([#4](https://github.com/p-stevenson/plectrify/pull/4))
- The drawer shows plugin pictures whole, with padding, instead of cropping them to fill the tile.
  ([#3](https://github.com/p-stevenson/plectrify/pull/3))
- Vite is updated to 6.4.6 and Vitest to 4.1.12, with their dependencies, to clear security
  advisories. ([6c56950](https://github.com/p-stevenson/plectrify/commit/6c56950))

## Removed

- **Report a bug** and **Suggest an idea** in the Info panel. They opened the original project's
  issue form. The diagnostics report is still there to copy.
  ([#14](https://github.com/p-stevenson/plectrify/pull/14))
- **The Neural Amp Modeler plugin built for Linux.** Loading captures into Neural Amp Modeler or
  Gateway is unchanged. ([#14](https://github.com/p-stevenson/plectrify/pull/14))
- **TONE3000.** The browser window, account, downloads, drawer tab, tone photos and "starting
  knobs" are gone. Rigs and patches that already use a downloaded tone still load it from where it
  was saved. Load captures and impulse responses in the plugin's own editor instead.
  ([#9](https://github.com/p-stevenson/plectrify/pull/9))
- **The Packages panel**, with its one-click plugin installs, patch packs and starter bundle.
  Install plugins yourself, then scan for them. Plugins it installed earlier are still found, but
  patches from its packs are no longer listed. The drawer's Patches tab is now one A–Z list.
  ([#9](https://github.com/p-stevenson/plectrify/pull/9))
- **Installing updates from inside the app.** The app still says when the original Plectrify has a
  new release, and links to its release notes. The unused installer code is gone too.
  ([#8](https://github.com/p-stevenson/plectrify/pull/8),
  [#14](https://github.com/p-stevenson/plectrify/pull/14))
- **The light theme.** Anyone who had it on moves to Plectrify Dark. A custom theme can still have
  a light background. ([#4](https://github.com/p-stevenson/plectrify/pull/4))
- **The bundled Neural Amp Modeler plugin**, a prebuilt download on Windows and macOS. Install it
  yourself if you want it.
  ([6c56950](https://github.com/p-stevenson/plectrify/commit/6c56950))
- **The automatic starter bundle download** on first launch. ([6c56950](https://github.com/p-stevenson/plectrify/commit/6c56950))
