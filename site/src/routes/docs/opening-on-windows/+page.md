---
title: Running it on Windows
description: Smart App Control can block Plectrify, because the app you built is not code-signed. Here is what that means and how to get past it.
---

## What you may see

**"Smart App Control blocked an app that may be unsafe"**: a dark box naming `Plectrify.exe`, with no
button to run the app anyway. If Smart App Control is off on your PC, you will not see it, and there
is nothing to do here.

The other Windows warning, **"Windows protected your PC"**, is about downloaded files. An app you
built on your own PC was never downloaded, so it should not appear.

## Why

Windows wants a publisher's signature on an app, or a reputation built from many copies. A program
you just built has neither. It does not mean that anything is wrong with it.

## Getting past it

Smart App Control checks every program each time it starts, and it has no per-app exception.
Rebuilding does not help. The only way past it is to turn it off:

1. Open **Settings → Privacy & security → Windows Security → App & browser control**.
2. Under **Smart App Control**, click **Smart App Control settings**.
3. Choose **Off**.

Plectrify then opens normally.

Before you decide, know that **on older Windows 11 builds, turning Smart App Control off is
permanent** until Windows is reset or reinstalled. Newer builds let you switch it back on in
the same place. If your settings page warns that it cannot be turned back on, believe it.
Everything else in Windows Security (Microsoft Defender antivirus, SmartScreen, the firewall)
stays on either way.

The same switch can be set with one line of PowerShell. This sets the registry value behind
the settings page rather than calling a documented command, so prefer the settings page if
you can. Paste it into an ordinary PowerShell window; Windows asks for administrator
permission once:

```powershell
Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -Command "Set-ItemProperty -Path HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy -Name VerifiedAndReputablePolicyState -Value 0; CiTool.exe --refresh"'
```

If `CiTool.exe` is not found on your Windows version, restart the PC instead.

**Plugins are checked too.** Smart App Control also blocks unsigned plugin files (`.vst3`,
`.dll`), and many free amp sims and effects are unsigned. On a PC where it stays on, those
plugins would be refused even if Plectrify itself opened.
