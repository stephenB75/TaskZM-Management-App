# Platform sync — Web, iOS, and Android

## How updates reach people

| Where | What loads the UI | How updates ship |
|-------|-------------------|------------------|
| **Browser** | [app.taskzm.com](https://app.taskzm.com) | `git push origin main` (Railway) |
| **Installed iOS / Android app** | The copy of `dist/` inside the app | A new store build (`npm run mobile:build`, then archive) |
| **Backend (calendar, auth, roles)** | Supabase Edge Functions | `npm run deploy-functions` |

The store apps carry their own UI (`MOBILE_USE_CLOUD_WEB_APP = false` in [`mobile-constants.ts`](../src/lib/mobile-constants.ts)). App Review expects an app to be self-contained, not a window onto a website, and it means a web deploy can never change or break the reviewed app.

Two things follow:

- A UI fix needs both a web deploy and a new app build.
- People keep older app builds for a while, so edge function changes must keep working with them.

For quick on-device testing only, set `MOBILE_USE_CLOUD_WEB_APP` to `true` and run `npm run sync:cloud-shell`. `npm run check:release` stops a store build while it is on.

## Daily workflow (code changes, no store release)

After editing UI or app logic under `src/`:

```bash
npm run sync:platforms
```

This runs:

1. Service worker cache bump (from `package.json` version)
2. `vite build` → `src/dist/`
3. `cap sync` → iOS + Android web assets and plugins

Then:

- **Web:** commit and `git push origin main`
- **Native:** open Xcode / Android Studio only when you want to run or ship a device build

## Store / TestFlight release (version bump)

When submitting a new iOS or Android build:

1. Update [`src/lib/version.ts`](../src/lib/version.ts):
   - `APP_VERSION` (semver)
   - `BUILD_NUMBER` (e.g. `YYYYMMDD-N`)
   - `VERSION_NAME`, `VERSION_DATE`, `VERSION_HISTORY` entry
2. Match version in root and `src/package.json`
3. Run:

```bash
npm run mobile:build
```

This syncs version into Xcode + `build.gradle`, builds, and runs `cap sync`.

**Quick build-number only** (same `APP_VERSION`, new TestFlight upload):

```bash
npm run bump:build
npm run mobile:build
```

## Commands reference

| Command | Purpose |
|---------|---------|
| `npm run sync:platforms` | Build web + cap sync (most common after changes) |
| `npm run mobile:build` | Version sync + build + cap sync (store releases) |
| `npm run bump:build` | Increment `BUILD_NUMBER` + sync native version fields |
| `npm run sync-mobile-version` | Copy `version.ts` → iOS/Android only |
| `cd src && npm run cap:ios` | Open Xcode |
| `cd src && npm run cap:android` | Open Android Studio |

## What does *not* auto-update

- **Supabase Edge Functions** — `npm run deploy-functions`
- **App Store / Play listing** — manual in App Store Connect / Play Console
- **Native-only config** — `Info.plist`, entitlements, signing, Gradle signing

## iOS CocoaPods (first time or after plugin changes)

```bash
cd src/ios/App && bundle install && bundle exec pod install
```

See also [MOBILE_RELEASE.md](./MOBILE_RELEASE.md).

## iOS not showing latest UI?

Native apps load the **bundled** `dist/` copy, not app.taskzm.com. After `src/` changes you must sync and rebuild in Xcode.

### Checklist

1. **Sync web assets into the iOS project**
   ```bash
   npm run sync:platforms
   ```
   Or for a store build:
   ```bash
   npm run mobile:build
   ```

2. **Rebuild in Xcode** (WKWebView caches aggressively)
   - Product → **Clean Build Folder** (⇧⌘K)
   - Delete the TaskZM app from the device/simulator
   - Product → **Run** (⌘R)

3. **One-command prep** (sync + pods + reminders):
   ```bash
   bash scripts/ios-fresh-build.sh
   ```

4. **Confirm you are running the right app**
   - Bundle ID must be **`com.app.taskzm.com`** (see [`mobile-constants.ts`](../src/lib/mobile-constants.ts))
   - `npm run sync-mobile-version` keeps Xcode aligned with [`mobile-constants.ts`](../src/lib/mobile-constants.ts)

5. **Verify the build loaded**
   - Settings → About shows the current `APP_VERSION` from [`version.ts`](../src/lib/version.ts)
   - After sync, `src/dist/build-info.json` is copied into the iOS bundle; the app clears WKWebView cache when that build stamp changes

### Why web updates but iOS does not

| Web | iOS |
|-----|-----|
| Railway rebuilds on push to `main` | Requires local `cap sync` + Xcode run/archive |
| Service worker purges stale JS on version bump | No service worker on native; uses `build-info.json` + AppDelegate WK cache purge |
| Always serves latest deploy | `ios/App/App/public/` is gitignored — only updated by `cap sync` on your machine |

TestFlight/App Store builds only update after you archive and upload a new build.
