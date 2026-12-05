# Desktop/mobile app (Tauri) — scaffold notes

## What this is
A Tauri 2 scaffold (`src-tauri/`) wrapping the existing React/Vite app so it can run as a
native desktop app (Windows/Mac/Linux) and, later, mobile (Android/iOS) — all from this one
codebase, no separate app to maintain. Generated with `npx tauri init` + `npx tauri icon`,
then hand-fixed (see below). No Tauri-specific app code has been written yet: this is the
shell, not a feature.

## Does it cover mobile?
**Yes.** Tauri 2.0 (stable, not a beta) targets Android and iOS as well as desktop, from the
same `src-tauri/` project — confirmed from Tauri's own 2.0 release announcement. Real caveats:
- Mobile dev experience is rougher than desktop; not every Tauri plugin has full mobile
  support yet, and some things may need a little native Swift/Kotlin.
- Building for Android needs Android Studio + the Android SDK (free, ~25GB) on your machine.
- Building for iOS needs a Mac with Xcode, and an Apple Developer account ($99/yr) once you
  want to install on a device or submit to the App Store. Google Play has a one-time $25 fee.
- None of this can be built or tested in this sandbox (see below) — it genuinely needs to run
  on your machine / a CI runner with the right SDKs.

So your "if not, extend cache+outbox to Households/Attendance/Giving" condition didn't
trigger — but see the open question at the bottom, because extending that pattern is likely
worth doing anyway, independent of desktop/mobile.

## What was fixed from the generated scaffold
- `src-tauri/tauri.conf.json`: `identifier` → `com.overseercms.app` (was the placeholder
  `com.tauri.dev`); `security.csp` → the same policy the web app already serves via
  `public/_headers` (minus the two script hashes, which are Vite-build artifacts specific to
  the hosted site and don't apply to a bundled app); window size bumped to something usable
  (1200×800, was 800×600); added bundle metadata (publisher, category, description).
- `src-tauri/Cargo.toml`: package name `app` → `overseer`; filled in description, author
  (support email), license, repository — the generated defaults were all placeholders.
- `package.json`: added a `tauri` script (`npm run tauri -- dev` / `npm run tauri -- build`).

## What was verified here, and what wasn't
Verified in this sandbox:
- `npx tauri init` and `npx tauri icon` ran for real and produced a complete, real
  `src-tauri/` tree and icon sets for desktop, iOS and Android from the existing app icon.
- `cargo check` in `src-tauri/` **fails** here, at `gdk-sys`'s build script, because the
  system GTK/WebKit dev libraries (`webkit2gtk-4.1`, `javascriptcoregtk-4.1`, `gdk-3.0`, …)
  aren't installed and can't be installed in this sandbox (`apt-get install
  libwebkit2gtk-4.1-dev` can't find the package here). This is expected — Tauri's desktop
  build always needs the OS's native webview libraries, which a Linux dev machine normally
  has already (or installs with one `apt`/`dnf` command from the Tauri prerequisites page).

**Not verified here, and can't be:** an actual desktop build succeeding, an Android build, or
an iOS build. You'll need to try `npm install && npm run tauri -- dev` on your own machine
(Linux: install `libwebkit2gtk-4.1-dev` + friends first, see Tauri's "Prerequisites" docs for
your OS; Windows/Mac need nothing extra beyond what Tauri's installer checks for).

## Action item: CORS
The API's allowed origins (`Cors:AllowedOrigins` in config/Azure App Service settings) is an
explicit allowlist. A packaged Tauri app calls the API from its own webview origin (typically
`tauri://localhost` on desktop, `https://tauri.localhost` on Windows) — **not** one of your
existing web origins. Once you've got a build running locally and can see which origin it's
actually using, add it to `Cors:AllowedOrigins` in Azure, or every API call from the desktop/
mobile app will be rejected by CORS before it even gets a chance to fail for any other reason.

## Open question for you
Should I go ahead and extend the cache+outbox pattern (the Dexie local cache + offline queue
from PR #75) to Households, Attendance, and Giving now, regardless of the mobile answer above?
It's the same mechanical pattern per entity (a Dexie table + an `OutboxOp` variant + wiring
the form/list pages), so it's straightforward to do — just confirming before I spend the time,
since your message framed it as conditional on Tauri not covering mobile, and it does.
