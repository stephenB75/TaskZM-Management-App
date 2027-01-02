/**
 * Settings Panel UI Text Constants
 * Centralized text strings for settings panel components
 */

export const SETTINGS_PANEL_UI_TEXT = {
  profile: {
    saveProfile: 'Save Profile',
    saving: 'Saving…',
    profile: 'Profile',
    userProfile: 'User Profile',
    user: 'user',
    fallbackName: '—',
    fallbackEmail: '—',
    proMember: 'Pro Member',
    freeMember: 'Free Member',
    plan: 'Plan',
    billing: 'Billing',
    pro: 'Pro',
    free: 'Free',
    role: 'Role',
    team: 'Team',
    emailLabel: 'Email',
  },
  priorityLevels: {
    sectionTitle: 'Priority Levels',
    intro: 'Tasks can be assigned one of four priority levels. These help you and the auto scheduler focus on what matters most.',
    urgent: {
      label: 'Urgent',
      description: 'Critical items that need immediate attention. Shown first in lists and by the scheduler.',
    },
    high: {
      label: 'High',
      description: 'Important tasks that should be done soon. Scheduled ahead of medium and low priority.',
    },
    medium: {
      label: 'Medium',
      description: 'Standard tasks with normal importance. Balanced with the rest of your schedule.',
    },
    low: {
      label: 'Low',
      description: 'Nice-to-do or flexible items. Fitted in when time allows; can be deferred without impact.',
    },
  },
  categories: {
    account: 'Account & billing',
    integrations: 'Integrations',
    tasks: 'Tasks & organization',
    scheduling: 'Scheduling',
    preferences: 'Display & preferences',
    engagement: 'Achievements & help',
    you: 'You',
    plan: 'Plan',
    accountGroup: 'Account',
  },
    sections: {
    userProfile: {
      description: 'Your name, avatar, email, and team details',
    },
    security: {
      description: 'Face ID, Touch ID, and remote notifications',
    },
    subscription: {
      description: 'Current plan, billing, and included features',
    },
    calendar: {
      description: 'Connect Google, Apple, or Outlook calendars',
    },
    notifications: {
      description: 'Due-date and still-open reminders',
    },
    tags: {
      description: 'Create and manage tags for your tasks',
    },
    priorityLevels: {
      description: 'How urgent, high, medium, and low priorities work',
    },
    aiSettings: {
      description: 'Auto-scheduling, priorities, and daily hour limits',
    },
    dateTime: {
      description: 'Time format, week start, and appearance',
      timeFormat: {
        sectionLabel: 'Time Format',
        toggleOnLabel: '24-hour (14:00)',
        toggleOffLabel: '12-hour (2:00 PM)',
        descriptionWhenOn:
          'On: times use 24-hour format (e.g. 14:00). Turn off for 12-hour format with AM/PM (e.g. 2:00 PM).',
        descriptionWhenOff:
          'Off: times use 12-hour format with AM/PM (e.g. 2:00 PM). Turn on for 24-hour format (e.g. 14:00).',
      },
      weekStart: {
        sectionLabel: 'Week Starts On',
        toggleOnLabel: 'Monday',
        toggleOffLabel: 'Sunday',
        descriptionWhenOn:
          'On: calendar and week views start on Monday (Sunday appears at the end of the week). Turn off to start on Sunday.',
        descriptionWhenOff:
          'Off: calendar and week views start on Sunday (Saturday at the end of the week). Turn on to start on Monday.',
      },
      theme: {
        sectionLabel: 'Theme',
        systemToggleLabel: 'Use System Theme',
        descriptionWhenSystemOn:
          'On: appearance follows your device (light or dark) and updates when the system theme changes. Turn off to choose Light or Dark yourself.',
        descriptionWhenSystemOff:
          'Off: you pick Light or Dark mode below. Turn on to match your device theme automatically.',
        darkModeLabel: 'Dark Mode',
        descriptionWhenDarkOn:
          'On: dark backgrounds with light text. Turn off for light mode.',
        descriptionWhenDarkOff:
          'Off: light backgrounds with dark text. Turn on for dark mode.',
      },
    },
    rollover: {
      description: 'Move incomplete tasks to the next day automatically',
    },
    hours: {
      description: 'Work, personal, and project hours by day type',
      weekdayLabel: 'Weekdays',
      weekendLabel: 'Weekends',
    },
    awards: {
      description: 'Track milestones and earned achievements',
    },
    appTour: {
      description: 'Replay the guided walkthrough of TaskZM',
    },
    about: {
      description: 'Version info, policies, and account actions',
    },
    whatsNew: {
      title: "What's new",
      description: 'New features and fixes in each version',
    },
  },
  security: {
    sectionTitle: 'App Security',
    biometricLock: {
      label: 'Require Face ID / Touch ID',
      description: 'Lock TaskZM when you leave the app and return from the home screen.',
      unavailable: 'Biometric unlock is not available on this device.',
      enabled: 'App lock enabled',
      confirmReason: 'Confirm it is you to turn on app lock',
      verifyFailed: 'Could not verify your identity. Try again.',
    },
    pushNotifications: {
      label: 'Remote push notifications',
      description: 'Receive task alerts from TaskZM even when the app is closed.',
      permissionDenied: 'Push permission denied. Enable notifications in iOS Settings.',
      testButton: 'Send test push',
      testSending: 'Sending…',
      testSent: 'Test push sent. It should arrive in a few seconds.',
      testNoDevice: 'This device is not registered for push yet. Reopen the app and try again.',
      testFailed: (reason: string) => `Test push failed: ${reason}`,
    },
  },
} as const;
