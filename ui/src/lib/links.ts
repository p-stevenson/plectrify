/**
 * Outbound links to the project's public pages — every one of them in a single
 * file, so moving the repository is one edit.
 *
 * Opened through the engine's `openExternalUrl` rather than an `<a href>`: in
 * the host the UI is a single WebView with no tabs, so a normal link would
 * navigate the app itself away.
 */

const ORG = '60cycle';
const REPO_SLUG = `${ORG}/plectrify`;
const REPO = `https://github.com/${REPO_SLUG}`;

/** 60 Cycle, who make Plectrify, and the free plugins beside it. */
export const ORG_URL = `https://github.com/${ORG}`;

export const REPO_URL = REPO;

/** The product site — downloads, docs, the marketing pages (`site/`). */
export const SITE_URL = 'https://plectrify.com';

/** What changed in the original project, per release. This fork's own changes
    are in CHANGELOG.md. */
export const CHANGELOG_URL = `${REPO}/releases`;

/** The licence and the third-party attributions it carries (JUCE, WebView2). */
export const NOTICES_URL = `${REPO}/blob/main/THIRD_PARTY_NOTICES.md`;

/** The endpoint behind the update check. This one already excludes drafts and
    prereleases, so nothing on the client has to filter them out. */
export const LATEST_RELEASE_API_URL = `https://api.github.com/repos/${REPO_SLUG}/releases/latest`;

/** The community server — questions, rig sharing, release announcements. A
    permanent invite (no expiry, no use limit), so it can be baked into shipped
    builds. Must stay an `https://discord.gg/…` URL: the native side only
    launches https, so a `discord://` deep link would be dropped without a
    word. */
export const DISCORD_URL = 'https://discord.gg/dxQBanJr2X';
