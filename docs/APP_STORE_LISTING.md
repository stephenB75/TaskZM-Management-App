# TaskZM — App Store Listing (v2.0.2)

Copy for App Store Connect. Bump the build number with `npm run bump:build` before upload, then run `npm run mobile:build`. See [`MOBILE_RELEASE.md`](MOBILE_RELEASE.md) for the build and submission steps.

## App information

| Field | Value |
|---|---|
| Name (30 max) | TaskZM: Planner & To-Do |
| Subtitle (30 max) | AI scheduling for your day |
| Primary category | Productivity |
| Secondary category | Business |
| Age rating | 4+ |
| Bundle ID | `com.app.taskzm.com` |
| Support URL | `https://app.taskzm.com/support` |
| Privacy Policy URL | `https://app.taskzm.com/privacy` |

### Keywords (100 max)

```
agenda,to do,todo list,tasks,schedule,calendar,pomodoro,focus,gtd,productivity,reminders,habit
```

### Promotional text (170 max, editable without review)

```
TaskZM 2.0 is here: a cleaner timeline, swipe-to-complete, iCloud calendar sync, and reliable reminders. Plan your day in seconds and let the AI fill the gaps.
```

## Product page header and search results

The header (top of the product page) and the search result card both show the icon, **name** and **subtitle**; the search card adds the **first three screenshots** (iPhone portrait). The App Store indexes words in the name and subtitle, so the keyword field below avoids repeating them.

### Header

| Field | Recommended | Characters |
|---|---|---|
| Name (30 max) | TaskZM: AI Planner & To-Do | 26 |
| Subtitle (30 max) | Schedule tasks around meetings | 30 |

Alternatives (all within limits):

| Name | Subtitle |
|---|---|
| TaskZM: Planner & To-Do (current, 23) | Auto-schedule your tasks (24) |
| TaskZM: AI Day Planner (22) | Smart schedule & to-do list (27) |
| | Tasks, calendar & focus timer (29) |

### Search results

Keywords (100 max), paired with the recommended name and subtitle — 97 characters, no spaces after commas:

```
todo,list,calendar,agenda,pomodoro,focus,reminder,organizer,checklist,timeblock,gtd,daily,routine
```

First three iPhone screenshots shown in search (order from [`app-store-screenshots/README.md`](app-store-screenshots/README.md)):

1. Your whole day, on one timeline. — matches "planner"
2. Tasks and meetings, side by side. — matches the subtitle
3. Type it. TaskZM schedules it. — matches "AI" and auto scheduling

Promotional text option for after the 2.0 launch (146 of 170, editable without review):

```
Plan your day in seconds: TaskZM fits every task around your meetings, then keeps you on track with reminders and a built-in Pomodoro focus timer.
```

Name and subtitle changes need a new app version submission; keywords also change only with a new version.

## Description

```
TaskZM is getting things done in its simplest form. Capture tasks, see your day on one timeline, and let the auto scheduler find time for what matters — around your calendar, not on top of it.

PLAN YOUR DAY
• A single timeline for today with tasks and calendar events side by side
• A week view to see what's coming and rebalance your load
• Inbox for quick capture, so nothing slips through
• Swipe a task right to mark it done

SCHEDULE AUTOMATICALLY
• The auto scheduler places tasks into open time slots
• Respects your working hours for each category and your existing calendar events
• Adds breathing room between back-to-back tasks
• Unfinished tasks from past days roll over to your inbox (recurring tasks keep their own schedule)

STAY FOCUSED
• Built-in Pomodoro timer on any task, with focus minutes logged automatically
• Reminders for upcoming and due tasks, delivered as iOS notifications
• Face ID app lock to keep your plans private

CONNECT YOUR CALENDARS
• Sync with iCloud, Google, and Outlook calendars
• Imported events appear on your timeline and block out busy time

ORGANIZE YOUR WAY
• Folders, priorities, categories, and custom tags
• Recurring tasks and task dependencies
• Analytics to see where your time goes
• Achievements to celebrate your streaks

WORK WITH YOUR TEAM
• Share a workspace and assign tasks
• Choose who can manage, edit, or only view
• Keep separate workspaces for separate projects

WORKS EVERYWHERE
• Your tasks sync across iPhone, iPad, and the web at app.taskzm.com
• Light and dark mode, on every screen size

TASKZM PRO
Free includes unlimited tasks, custom tags, the Pomodoro timer, and 3 auto-scheduler runs per week. Pro unlocks:
• Unlimited auto scheduling
• Calendar sync
• Recurring tasks
• Task hours by category and automatic rollover
• Analytics
Pro Yearly adds unlimited calendar connections and recurring tasks, team collaboration, task templates, task dependencies, multiple workspaces, and full analytics history.

Pro Monthly: $3.99/month. Pro Yearly: $39.99/year.
Payment is charged to your Apple ID at confirmation of purchase. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel anytime in your Apple ID account settings.

Terms of Use: https://app.taskzm.com/terms
Privacy Policy: https://app.taskzm.com/privacy
```

## What's New in 2.0.0

```
TaskZM 2.0 — a fresh new look.

• Redesigned timeline and week view with calendar events alongside your tasks
• Swipe a task right to mark it done
• Calendar events now match your app colors
• Archive matches the rest of the app
• iCloud calendar sync is faster and more reliable
• Reliable reminders and notifications on iPhone
• Face ID app lock fixed
• Pomodoro timer is easier to find, right inside each task
• New inclusive profile avatars
• Better layouts for larger screens
• Shared and separate workspaces, with view-only access
• Smoother sign in and sign up
• Stability fixes for task creation and syncing
```

## App Review notes

```
Sign-in: please use this account, which has Pro and sample data:
  Email: [REVIEW EMAIL]
  Password: [REVIEW PASSWORD]
The "Try Demo Account" button also works, but demo sessions end after 15 minutes and their data is deleted.

Subscriptions: Pro Monthly and Pro Yearly are auto-renewable subscriptions handled via StoreKit (RevenueCat). Open Settings → Subscription to view plans; "Restore Purchases" is on the same screen.

Permissions:
• Notifications — task reminders for upcoming and due tasks.
• Face ID — optional app lock, off by default (Settings → Security).
• Calendar sync — optional; connects iCloud (CalDAV app-specific password), Google, or Outlook accounts from Settings → Calendar Integrations.

Workspaces: open the menu and tap the workspace name to switch, create, rename, leave or delete a workspace. The review account belongs to a shared workspace.

Enhanced AI planner: off by default. When someone turns it on in Settings, the text they send to the planner and their open tasks go to a third-party AI provider (Groq); the setting explains this before it is enabled.

Account deletion: Settings → Profile → Delete Account.
```

## App Privacy answers

These match the in-app privacy policy (`src/lib/legal-content.ts`) and `PrivacyInfo.xcprivacy`. Confirm against production before submitting.

- **Data used to track you:** none. No ads and no third-party tracking. The website uses Google Tag Manager; the apps do not load it.
- **Data linked to you, used for app functionality:**
  - Contact info: name and email.
  - User content: tasks, notes, and imported calendar events.
  - Identifiers: user ID, and device ID (the push notification token).
  - Purchases: subscription status.
- **Diagnostics:** answer yes only if crash or analytics reporting is enabled in production.

## Before submitting

- [ ] Deploy the edge function and the web app, so the server matches the build and `/privacy`, `/terms` and `/support` are live.
- [ ] Read the privacy policy and terms in `src/lib/legal-content.ts`, and confirm `support@taskzm.app` and `privacy@taskzm.app` receive mail.
- [ ] Create the review account with Pro, sample tasks and a shared workspace, then fill in the credentials above.
- [ ] Add the App Privacy answers, the age rating questions and, for the EU, trader status in App Store Connect.
- [ ] Confirm prices match the App Store Connect subscription products (defaults in `src/lib/subscription-constants.ts`) and submit both subscriptions with the build.
- [ ] Test Google and Outlook calendar connections on a device. If Outlook is not configured, take it out of the description.
- [ ] Bump the build number, run `npm run mobile:build`, and archive in Xcode.
