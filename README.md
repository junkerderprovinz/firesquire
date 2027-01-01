<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/banner-dark.png">
    <img src="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/banner.png" alt="FireSquire" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/junkerderprovinz/firesquire/actions/workflows/release.yml"><img src="https://img.shields.io/github/actions/workflow/status/junkerderprovinz/firesquire/release.yml?label=Build&style=for-the-badge&logo=githubactions&logoColor=white" alt="Build" height="36"></a>&nbsp;
  <a href="https://github.com/junkerderprovinz/firesquire/actions/workflows/lint.yml"><img src="https://img.shields.io/github/actions/workflow/status/junkerderprovinz/firesquire/lint.yml?branch=main&label=Lint&style=for-the-badge&logo=githubactions&logoColor=white" alt="Lint" height="36"></a>&nbsp;
  <a href="https://developer.mozilla.org/docs/Web/JavaScript"><img src="https://img.shields.io/badge/Language-JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=white" alt="JavaScript" height="36"></a>&nbsp;
  <a href="https://ca.unraid.net/apps/firesquire-1kfn2tx0m30xk1"><img src="https://img.shields.io/badge/Unraid-Plugin-f15a2c?style=for-the-badge&logo=unraid&logoColor=white" alt="Unraid Plugin" height="36"></a>&nbsp;
  <a href="https://github.com/junkerderprovinz/firesquire/releases"><img src="https://img.shields.io/github/v/release/junkerderprovinz/firesquire?style=for-the-badge&logo=github&logoColor=white&label=Release" alt="Release" height="36"></a>&nbsp;
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-blue?style=for-the-badge&logo=gnu&logoColor=white" alt="License: AGPL-3.0" height="36"></a>
</p>

<p align="center">
An Unraid plugin that answers one question before you reboot: <b>will the box come back up clean?</b><br>
FireSquire reads the live host state and gives you a single verdict (<b>All clear / Smouldering / The roof is on fire</b>) with the exact findings, so you never reboot into a known landmine. Advisory only: it reads the host. On the flash it writes a test file that it deletes right away, and it keeps the CRC error count and the SMART values of each disk there, so it notices when one rises, along with 30 days of the Health tab's lights.
</p>

<br>

<p><a id="table-of-contents" href="#table-of-contents"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sections/table-of-contents-dark.svg"><img src=".github/assets/sections/table-of-contents.svg" alt="Table of Contents" width="100%"></picture></a></p>

1. [Support](#1-support)
2. [What is this?](#2-what-is-this)
3. [Screenshots](#3-screenshots)
4. [What it checks](#4-what-it-checks)
5. [How it works](#5-how-it-works)
6. [Install](#6-install)
7. [Development](#7-development)
8. [License](#8-license)
9. [How AI is used here](#9-how-ai-is-used-here)

<br>

<p><a id="1-support" href="#1-support"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sections/1-support-dark.svg"><img src=".github/assets/sections/1-support.svg" alt="1. Support" width="100%"></picture></a></p>

<p align="center">
A one-knight job: I build it, keep it running, work through the issues and add what people ask for, until nothing is missing. It is free, with no accounts, no telemetry, no ads and no paid tier. No asterisk anywhere. Nothing readable ever leaves your own walls. Forged on evenings and weekends, with heart and stubbornness.
</p>

<p align="center">
If it has earned a place on your server or computer, toss a coin to your knight: it helps cover the costs and keeps the project alive. It also makes this knight's heart beat a little faster. Three ways below, whichever suits you.
</p>

<p align="center">
  <a href="https://buymeacoffee.com/junkerderprovinz"><img src="https://raw.githubusercontent.com/junkerderprovinz/junkerderprovinz/main/donate/buttons/give.svg#svgView(viewBox(-23.082,-20.153,888.064,285.606))" alt="Buy me a coffee" width="168.773" height="54.278"></a>
  <a href="https://www.paypal.com/donate/?hosted_button_id=76FVV52TKXTUS"><img src="https://raw.githubusercontent.com/junkerderprovinz/junkerderprovinz/main/donate/buttons/give.svg#svgView(viewBox(890.818,-20.153,888.064,285.606))" alt="PayPal" width="168.773" height="54.278"></a>
  <a href="https://junkerderprovinz.github.io/junkerderprovinz/"><img src="https://raw.githubusercontent.com/junkerderprovinz/junkerderprovinz/main/donate/buttons/give.svg#svgView(viewBox(1804.718,-20.153,888.064,285.606))" alt="Donate with crypto" width="168.773" height="54.278"></a>
</p>

<br>

<p><a id="2-what-is-this" href="#2-what-is-this"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sections/2-what-is-this-dark.svg"><img src=".github/assets/sections/2-what-is-this.svg" alt="2. What is this?" width="100%"></picture></a></p>

A reboot is never 100% guaranteed, but a large class of "it didn't come back right" is **predictable from the current live state**. FireSquire inspects that state before you reboot and gives you a single, honest verdict:

- **All clear**: nothing found that should block a reboot
- **Smouldering**: non-fatal issues you should know about first
- **The roof is on fire**: conditions likely to make the reboot come back dirty

It is **advisory only**. It reads the system and reports. It never stops, mounts or unmounts anything, because acting on the host is exactly what tends to cause reboot trouble in the first place. On the flash it writes the flash write test, an empty file on `/boot` that it deletes as soon as it has been created, and three small files in `/boot/config/plugins/firesquire`: `crc.state` with the CRC error count of each disk, `smart.state` with the SMART values of each disk and `health.history` with the Health tab's lights of the last 30 days. It rewrites each one only when a value in it changes. The last report lives in RAM, in `/var/local/firesquire`, and so does the status TollRoll shows for FireSquire, in `/var/local/fortress`, which FireSquire writes after every check and again every hour.

The plugin adds a **FireSquire** button next to *Reboot* on the **Main** tab, a flame icon next to *Reboot* in the server tile on the **Dashboard**, and a **Settings → User Utilities → FireSquire** page with a short description. Click any of them and a **live progress bar** shows each check as it runs, then read the verdict and reboot. Each problem finding is a **click-through link** straight to the page where you fix it: syslog and disk/IO findings open the System Log viewer, array/parity/SMART/space findings open Main, running VMs open the VMs tab, and so on. The report follows your Unraid light/dark theme and **the language configured in the Unraid UI** (all 26 supported languages, English fallback).

<br>

<p><a id="3-screenshots" href="#3-screenshots"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sections/3-screenshots-dark.svg"><img src=".github/assets/sections/3-screenshots.svg" alt="3. Screenshots" width="100%"></picture></a></p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/screenshots/firesquire-1.png"><img src="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/screenshots/firesquire-1-light.png" alt="FireSquire&#x27;s report over the Dashboard with the verdict Smouldering and five warnings, followed by the checks that passed" width="100%"></picture><br>
  You get one verdict and a card for each finding, such as an open file, CRC errors or an old flash backup.
</p>

<br><br>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/screenshots/firesquire-2.png"><img src="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/screenshots/firesquire-2-light.png" alt="FireSquire&#x27;s report with the verdict The roof is on fire, a running parity check and a degraded ZFS pool at the top" width="100%"></picture><br>
  A running parity check or a degraded ZFS pool turns the beacon red.
</p>

<br><br>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/screenshots/firesquire-3.png"><img src="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/screenshots/firesquire-3-light.png" alt="FireSquire over the Main tab after a click on Reboot, with its findings and the buttons Cancel, Check again and Reboot anyway" width="100%"></picture><br>
  When you click Reboot, FireSquire checks first and shows what it found, then you decide.
</p>

<br><br>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/screenshots/firesquire-4.png"><img src="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/screenshots/firesquire-4-light.png" alt="Unraid&#x27;s Main tab with five disks and the FireSquire button between Reboot and Shutdown" width="100%"></picture><br>
  A FireSquire button on the Main tab starts the check with one click.
</p>

<br><br>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/screenshots/firesquire-5.png"><img src="https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/.github/assets/screenshots/firesquire-5-light.png" alt="FireSquire&#x27;s settings page with the tabs General, Health, Notifications, Fortress and Info, what the check covers and the button to run it" width="100%"></picture><br>
  FireSquire's page under User Utilities lists what the check covers and lets you run it whenever you like.
</p>

<br>

<p><a id="4-what-it-checks" href="#4-what-it-checks"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sections/4-what-it-checks-dark.svg"><img src=".github/assets/sections/4-what-it-checks.svg" alt="4. What it checks" width="100%"></picture></a></p>

**Critical: a failure here means The roof is on fire**

- Array started and clean (no disabled / invalid / missing disks)
- No parity check / sync / rebuild / clear in progress, mover not running
- No container mounting a host runtime directory (`/var/run`, `/run`, `/var/run/libvirt`, …, with `docker.sock` excepted), the bind class that can take libvirt/docker down on reboot
- No stuck `docker.img` / `libvirt.img` loop (attached-but-not-mounted, or a loop backing a deleted file)
- Flash `/boot` mounted and writable
- ZFS pools not degraded, faulted or unavailable, and no ZFS device with read, write or checksum errors
- No btrfs device with errors in `btrfs device stats`

**Caution: worth knowing before you reboot**

- Crashes since last boot in the syslog (segfault, general-protection-fault, OOM, kernel panic, call traces)
- Low free space on `/`, `/var/log` (both RAM), `docker.img`, cache
- VMs currently running (a reboot force-stops them)
- A core service down right now (dockerd / libvirtd / emhttpd)
- Paths under `/mnt` that no longer exist but a container (stopped ones included), a VM disk or an ISO still points to. A path on a pool or array that isn't mounted is told apart from a folder that is gone
- Containers on a Docker network that no longer exists, stopped ones included, since Docker refuses to start them, and containers that borrow the network of a container that is missing or does not start at boot
- Two containers that run or start at boot and want the same host port, since the second one would fail to start
- SMART health (`smartctl -H`) on every disk that is awake. A disk that sleeps stays asleep, so a scheduled check never spins up the array
- A UDMA CRC error count that rose since the last check, which usually means a bad cable or port
- Read errors of the flash stick in the syslog, since Unraid boots from it
- A last shutdown that ran out of time, with the shutdown time-out to set in Disk Settings, worked out from how long the VMs and containers took to stop
- A shutdown time-out (Disk Settings) too short for the containers and VMs together, and containers that ask for more stop time than Docker Settings give them
- An unclean last shutdown, so the next array start runs a parity check
- Files open or being written over SMB or NFS, with the share and the machine
- A UPS on battery or almost empty, when Unraid's UPS service runs
- A flash backup older than a week, from BombVault in your fortress or from Unraid Connect

Every disk finding names the port from `/dev/disk/by-path`, such as `sdc [pci-0000:00:17.0-ata-3]`, so you know which cable to look at. When a disk check finds something, FireSquire links to a SMART history app if one runs on the server, or suggests one from Community Apps.

**Your fortress**: if FireSquire has joined a fortress, it asks the other apps there what they are doing. Work a reboot would cut short, such as a running backup or update, sets the roof on fire and names the app, the device, the task and its progress. What an app needs from you has nothing to do with a reboot, so it stays out of the report. TollRoll shows it. You join on the settings page with your phrase, the twelve words. FireSquire keeps only its own keys, never the phrase, and lists the other apps there as connected or not reachable. Without a fortress the group stays out of the report.

**Info**: uptime, kernel, Unraid version.

**Before every reboot and shutdown**: when you reboot or shut down from the WebGUI, on Main, on the Dashboard or from the update banner, FireSquire runs the check first. All clear goes straight on. With Smouldering or The roof is on fire you see the findings and decide: reboot anyway, or cancel and keep the server up. FireSquire changes none of Unraid's files for this, and removing the plugin removes the check.

**The Health tab**: every check, scheduled or before a reboot, leaves a light for each part of the server: Disks, Array and pools, Docker, VMs, Flash, Network, System and Fortress. System holds the crashes in the syslog, the room in RAM for / and /var/log and the core services dockerd, libvirtd and emhttpd. Each light shows what lies behind it and a strip of the last 30 days. On top of the checks above, the tab watches the SMART values of every disk by serial and says as soon as the reallocated or pending sectors rise, or a disk runs much hotter than usual, long before SMART calls it failing. It also watches free room on the flash, Unraid's certificates, network links that fell below a gigabit or to half duplex, bonds that lost a member, paused VMs and the state of the other apps in your fortress. A card below the lights lists, for each pool and for each array disk without parity, the running containers and VMs that would stop if it went away. A pool that holds Docker's storage or libvirt.img takes all of them along. With parity, the array disks share one line, since parity stands in for one that is missing. A mirrored pool shows that it rides out a failed drive. The reboot verdict stays on the General tab: TollRoll tells you what happened, the Health tab how the server stands now. An area that gets worse goes to your notification channels.

**Settings worth a look**: below the lights, in a card of its own that never colours one, FireSquire gives advice on the setup: a share set to its pool alone that still has files on the array, the shares of appdata, docker.img, libvirt and the VM disks set to end up on the array, a share naming a pool that no longer exists, plugins with an update waiting, plugins not made for your Unraid version, and container templates on the flash that aren't valid XML, that two containers share, or that hold a port, path or network Docker would refuse. It also names containers that may do much more than a container usually can: privileged ones, ones with access to Docker itself, ones that see the host's processes and ones with extra rights that reach into the host. Many apps need those rights, so each of these lines has a button that hides it, and the line comes back if the container's rights change.

**Before the array stops**: Stop on Main or on the Dashboard runs a short check first, the same way a reboot does: processes with files open in the array, snapshots, mounts and images inside it, VMs without a connected guest agent, a parity operation or the mover that a stop would cut short, the running containers and a shutdown time-out that is too short. With nothing in the way the array stops right away. FireSquire changes none of Unraid's files for this either.

**Notifications and a schedule**: on the settings page you pick channels from tiles with the services' logos: Unraid's own notifications, Apprise, ntfy, Gotify, Matrix, Discord, Slack, email, a webhook or Healthchecks. The switch on a channel's row saves at once, and a channel you add or edit is saved when you press Save in its window. FireSquire sends its verdict when a check ends in Smouldering or The roof is on fire, and once more when it is back to All clear. A check without findings sends nothing. A daily or weekly schedule runs the check without a click, at the hour and minute you pick. The channels are stored in `/boot/config/plugins/firesquire/notify.json`, and the secrets in them never reach the browser. When TollRoll in your fortress collects the notifications of your apps, FireSquire hands its messages to TollRoll, which sends them through its channels and its quiet hours. If TollRoll is out of reach or does not take a message, FireSquire sends it through its own channels as before, and its Healthchecks pings always go out from FireSquire itself.

### Honest limits

This is an early-warning check, not an oracle. Genuine hardware, BIOS or timing failures during boot cannot be seen from a running system. What it *does* cover reliably is the state-detectable class: pinned mounts, stuck loops, an unclean array, in-flight array operations, a low-on-RAM or crash-looping box.

<br>

<p><a id="5-how-it-works" href="#5-how-it-works"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sections/5-how-it-works-dark.svg"><img src=".github/assets/sections/5-how-it-works.svg" alt="5. How it works" width="100%"></picture></a></p>

A single Bash engine (`firesquire-check.sh`) runs the checks by querying the tools Unraid already ships: `mdcmd`, `losetup`, `docker`, `smartctl`, `df`, `pgrep`. No daemon. For the fortress and the notifications it calls the small `fortress` and `notify` helpers, which the plugin downloads from ParleyPort's releases and checks against their checksums. It prints a human-readable report on a console, or machine-readable JSON for the WebGUI:

```bash
firesquire-check.sh          # human-readable report
firesquire-check.sh --json   # machine-readable (used by the WebGUI)
```

Exit code mirrors the verdict: `0` = All clear, `1` = Smouldering, `2` = The roof is on fire. The JSON names them by their codes `GO`, `CAUTION` and `NO-GO`.

The WebGUI layer is a small PHP page (`FireSquireReport.php`) that runs the engine and renders the verdict in an Unraid modal.

<br>

<p><a id="6-install" href="#6-install"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sections/6-install-dark.svg"><img src=".github/assets/sections/6-install.svg" alt="6. Install" width="100%"></picture></a></p>

**Community Apps** *(planned)*: search for **FireSquire** in the Apps tab.

**By URL (today):** Unraid → **Plugins** → **Install Plugin**, paste:

```
https://raw.githubusercontent.com/junkerderprovinz/firesquire/main/plugin/unraid/firesquire.plg
```

<br>

<p><a id="7-development" href="#7-development"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sections/7-development-dark.svg"><img src=".github/assets/sections/7-development.svg" alt="7. Development" width="100%"></picture></a></p>

The plugin files live under [`src/`](src/) mirroring the on-disk layout
(`/usr/local/emhttp/plugins/firesquire/`). The release `.txz` is built by CI on
a tagged push (`v*`), built on Linux so executable bits are preserved.

```
plugin/
  unraid/firesquire.plg   installer: fetch the .txz from the GitHub release, install it
  firesquire.plg          3.9.9 bridge at the old address: installs the same release, then swaps in unraid/firesquire.plg
  pkg_build.sh            package src/ into the .txz
  test/                   node tests, one file per topic
```

Assets (icon, banner) are generated with
[`.github/assets/render-assets.mjs`](.github/assets/render-assets.mjs).

<br>

<p><a id="8-license" href="#8-license"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sections/8-license-dark.svg"><img src=".github/assets/sections/8-license.svg" alt="8. License" width="100%"></picture></a></p>

**Copyright (C) 2026 Junker der Provinz.**

FireSquire is free software under the **GNU Affero General Public License v3.0** (AGPL-3.0); see [LICENSE](LICENSE). You may run, study, share and modify it. If you distribute it, or run a modified version as a network service, you must release your source under the same AGPL-3.0 terms and keep the existing copyright and attribution notices intact.

**Name and branding are not licensed.** The AGPL covers the source code only. "FireSquire", its logo and its branding remain reserved: a fork or derivative must use its own distinct name and branding, and may not present itself as FireSquire. This keeps it unambiguous which project is the original.

<br>

<p><a id="9-how-ai-is-used-here" href="#9-how-ai-is-used-here"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/sections/9-how-ai-is-used-here-dark.svg"><img src=".github/assets/sections/9-how-ai-is-used-here.svg" alt="9. How AI is used here" width="100%"></picture></a></p>

One knight builds this, and AI is one of the tools I work with, the same way I work with an editor or a compiler. It helps me write code and documentation and it checks my work, and that saves me a good many evenings. It does not make the decisions, though. I read and understand everything before it ships, and if something here breaks, that is on me and not on the tool.

You do not have to take my word for it. The code is open and every release note is written by hand. The issue tracker shows how problems actually get handled, including the ones I got wrong the first time. If you find something that is not right, open an issue and I will look at it.

<br>

Questions, bugs, ideas or feature requests? Please [open a GitHub issue](https://github.com/junkerderprovinz/firesquire/issues).
