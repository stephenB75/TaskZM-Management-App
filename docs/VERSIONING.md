# App versions

The version is `major.minor.patch`, for example `2.1.0`. People see it in Settings → About, and the notes for each version in Settings → What's new.

## When it goes up

| Level | Use it when | Example |
|-------|-------------|---------|
| `major` | The app feels like a new app: a full redesign, or a change to how people work in it | 2.1.0 → 3.0.0 |
| `minor` | People get a new feature or a redesigned screen | 2.1.0 → 2.2.0 |
| `patch` | A store release that only has fixes | 2.1.0 → 2.1.1 |

Small fixes and behind-the-scenes work keep the version. Every web deploy already gets its own build number, so browsers still pick up the change.

## How to raise it

Run this once, from the repo root, in the same pull request as the change:

```bash
npm run release -- minor --name "Month view on phones" \
  --note "See your whole month on your phone" \
  --note "Tasks no longer land on top of calendar events"
```

Add `--dry-run` to see the next version without changing anything. Write notes for the people who use the app, not for developers.

The command updates all of these, so none need editing by hand:

- `src/lib/version.ts`: version, name, date, build number and the version history
- Both `package.json` files and their lock files
- iOS (`project.pbxproj`) and Android (`build.gradle`)
- The service worker cache name and the README

If two pull requests both raise the version, the second one gets a merge conflict. Take the version from `main`, then run the command again.

After merging, the website updates by itself. The iPhone and Android apps need a new store build: see [PLATFORM_SYNC.md](./PLATFORM_SYNC.md).

For another store upload of the same version, use `npm run bump:build` instead.
