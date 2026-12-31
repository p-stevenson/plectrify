---
title: Knobs and patches
description: Put the four controls you actually play in front of you, hide the two hundred you do not, and save the result as something you can re-use.
---

## The problem with plugin UIs

A serious amp sim exposes a hundred parameters or more. Perhaps six of them are things you touch
between songs, and two are things you touch during one. The rest are setup: they matter once, and
then they are noise in front of you for the rest of the gig.

Plectrify's answer is that **a module starts empty**. Nothing is surfaced until you say so.

## Mapping a knob

Switch the toolbar to **Edit**, open the module's menu (the ⋯ on its card) and choose
**Controls**. The card unfolds into its control editor, with a **+** in each empty cell. Click
one, pick a parameter from the plugin (type to filter a long list), and it becomes a control on
the card. What kind of control follows from the parameter:

- **Knob**: a continuous value such as gain, tone or mix. A parameter with a few named positions
  snaps to them.
- **Switch**: a parameter the plugin reports as on/off, such as bright, boost, cab on/off.
  A switch that chooses between two things can say so; see below.
- **Meter**: any mapped control can be turned into a read-only display instead, for something
  the plugin reports rather than something you set: gain reduction, output level, a tuner's
  cents (drawn from the centre outward).

While the editor is open, hover a control to point it at a different parameter, drag it to
another cell, or remove it. **Controls** again folds the card back up.

Then make it yours. Rename it: the plugin's `Param 47` can simply be **Grit**. Give the module
a title and an accent colour, so the amp is unmistakably the amp when you glance at the rack
mid-song.

A switch can read something better than on and off, too. Hover it while the editor is open, click
**Aa**, and type what each position should say, such as **Jazz** and **Rock**. Leave a side blank
to keep the plugin's own text. The text is saved with your rigs and patches. Pointing the switch
at a different parameter clears it.

### Matching the plugin's range

The value above a knob is the plugin's own text, with its unit. The ring shows how far it is turned.
On a knob that runs from minus to plus, such as dB, the ring fills from zero. If the text is
missing or unhelpful, hover the knob while the editor is open, click the gear, and choose what it reads:

- **Plugin**: the plugin's own text, the default. You can set the decimals and add a unit the
  plugin leaves out.
- **dB**, **%** or **0–10**: a ready-made range to adjust.
- **Custom**: your own lowest and highest value, decimals and unit.

**Step** makes dragging and the arrow keys move in even amounts, such as 0.5. Leave it blank for
smooth movement. A knob whose positions the plugin fixes has no step to set.

A range changes what the knob shows, not what the plugin does. It is spread evenly between the two
ends, so where a plugin's own control is uneven, as frequency often is, only the ends will match.
Use **Plugin** there. The settings are saved with your rigs and patches. Pointing the knob at a
different parameter clears them.

To set an exact value, fold the editor away, click the number above the knob and type.
With the knob selected, Enter does the same. If a plugin doesn't give Plectrify enough to work out
where a number belongs, the number says so when you point at it: give the knob a range first.

Mapped knobs and the plugin's own editor stay in sync in both directions. Turn a dial in the
plugin's window and your mapped knob follows it, because the app polls the plugin's parameters
continuously rather than assuming it is the only one changing them.

## Patches

Once a layout is good, save it as a **patch**. A patch holds:

1. Its **name**.
2. The **plugin it was built for**.
3. The **knob mapping**: which parameters, as which control type, under which labels.
4. The **module's look**: its title, colour, style, icon, texture and whether it shows its
   picture, because those are half of what makes a module recognisable.
5. The **plugin's own full tone**, captured as that plugin's state.

Apply a patch to any module hosting the same plugin and you get all of it back: the layout _and_
the sound.

A patch saved without a tone (some are shipped that way deliberately) applies its mapping alone
and leaves whatever tone the module already had. That is genuinely useful: one good mapping for
your favourite amp sim, re-usable across a dozen different sounds.

## Finding patches in the drawer

The module drawer has tabs for **Patches** and **Plugins**, and a **Favourites** tab
as soon as you have starred anything, beside its search. Patches are listed by name, and plugins
under their maker. A search looks in the open tab, and the other tabs show how many
matches they have. **Rescan** and the list of skipped plugins sit beside the Plugins tab. The view
menu at the right end of the drawer's top row holds the rest: card size (S, M, L, XL; S is one
line per card), the order of Favourites, which plugin types to show, **Show tag filters** and
**Edit tags…**.

What you add on top is **tags**. Choose **Tags…** from a card's ⋯ menu (or right-click the card),
and a small menu opens on it: tick the tags it should carry, or type to find one and press Enter.
A name no tag has yet becomes a new tag. A card can carry any number, and the menu stays open until
you click away or press Esc. On the Plugins tab, the company that makes a plugin is a tag too,
with nothing to set up.

The star on a card puts it in **Favourites**, one list across patches and plugins. Order it
**A–Z**, by when you starred it (**Recent**), or **Custom**, where you drag the cards into the
order you want.

Turn on **Show tag filters** and a row under the tabs shows the open tab's tags as chips with a
count each, and clicking a card opens its tag menu directly. Click a chip to show only what
carries it, and Ctrl-click (⌘-click on a Mac) more to show what carries any of them. Patches and
plugins keep separate tags, and each tab remembers its own chosen chips. While a chip or a search
is active, the tab is one alphabetical grid without headings, and the right end of the row says
how many of its cards are showing, with **Clear filters** to see them all again. **Edit tags…**
renames or deletes a tag on every card at once.

A category you gave a patch before tags existed is its first tag, so nothing you filed is lost.

## NAM captures and impulse responses

The drawer's **Captures** tab lists the NAM captures (`.nam`) and cabinet impulse responses
(`.wav`) you already have. Choose **Add folder** and pick the folder they are in. Open its
subfolders like any other, or search all of them at once.

Double-click a file to load it. It goes into the Gateway or Neural Amp Modeler card you touched
last, and that card's other settings stay as they are. With no such card in the rack, one is added
at the end of the chain. You can also drag a file onto a card, or into a gap to add a new one. One
of the two plugins has to be installed.

Plectrify does not copy the files, so a rig stops finding one that you move or rename.

## Why a patch is not a preset

A plugin's own preset is that plugin's tone, in that plugin's format, and it says nothing about
how you want to _play_ the thing. A patch is the tone **plus the interface you built for it**.
That is why applying one changes the module card in front of you, not just the sound coming out
of it.

> Patches were called presets in earlier versions. Anything you saved under the old name is
> migrated automatically the first time you launch a version that uses the new one: nothing to
> do and nothing lost.
