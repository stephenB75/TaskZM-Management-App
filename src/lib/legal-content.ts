/**
 * Privacy policy, terms and support text.
 * Single source for the in-app dialogs and the public /privacy, /terms and /support pages
 * (written by the legalPages plugin in vite.config.ts), whose URLs go in App Store Connect.
 */

import {
  DEFAULT_MONTHLY_PRICE,
  DEFAULT_YEARLY_PRICE,
  FREE_TIER_FEATURES,
  PRO_MONTHLY_FEATURES,
  PRO_YEARLY_FEATURES,
  type FeatureDefinition,
} from './subscription-constants';

export const SUPPORT_EMAIL = 'support@taskzm.app';
export const PRIVACY_EMAIL = 'privacy@taskzm.app';

/** A paragraph, or a bulleted list. */
export type LegalBlock = string | readonly string[];

export interface LegalSection {
  heading: string;
  blocks: readonly LegalBlock[];
}

export interface LegalDocument {
  /** URL path on the web app, without the leading slash. */
  slug: string;
  title: string;
  updated?: string;
  sections: readonly LegalSection[];
}

const describeFeatures = (features: FeatureDefinition[]): string[] =>
  features.map(({ text, detail }) => (detail ? `${text} (${detail})` : text));

export const PRIVACY_POLICY: LegalDocument = {
  slug: 'privacy',
  title: 'Privacy Policy',
  updated: 'December 28, 2026',
  sections: [
    {
      heading: 'Information We Collect',
      blocks: [
        'We collect the information you give us and the information needed to run TaskZM:',
        [
          'Account details: your name, email address, password (stored hashed) and avatar choice',
          'Content you create: tasks, notes, folders, tags, time tracking, awards and settings',
          'Calendar data, if you connect a calendar: event titles, times, locations and the credentials needed to sync',
          'Team details, if you use teams: the names and email addresses of people you invite, and their roles',
          'Subscription status, store and renewal dates. We never receive your full card details',
          'A push notification token for your device, if you turn on notifications',
        ],
      ],
    },
    {
      heading: 'How We Use Your Information',
      blocks: [
        'We use this information only to:',
        [
          'Provide TaskZM and sync it across your devices',
          'Schedule your tasks around your calendar and working hours',
          'Send the reminders, invitations and service messages you ask for or need',
          'Manage your subscription',
          'Respond to support requests and keep the service secure',
        ],
        'We do not sell your information, show ads, or track you across other apps and websites.',
      ],
    },
    {
      heading: 'AI Features',
      blocks: [
        'Auto scheduling, task suggestions and the standard planner run on your device. Words TaskZM learns from your tasks to improve suggestions stay on your device.',
        'The Enhanced AI planner is optional and off by default. If you turn it on in Settings, the planner messages and brain dumps you submit, together with the titles, dates, priorities, tags and subtasks of your open tasks, are sent through our servers to a third-party AI provider (currently Groq) to interpret your request. The provider does not use this data to train its models. You can turn this off at any time.',
      ],
    },
    {
      heading: 'Calendar Connections',
      blocks: [
        'When you connect a Google, Outlook or iCloud calendar, we access it only to sync events and tasks with TaskZM. Disconnecting a calendar in Settings removes its saved credentials.',
      ],
    },
    {
      heading: 'Who Processes Your Data',
      blocks: [
        'We share data only with providers that help us run TaskZM, and only what each one needs. They must protect it to the same standard described here:',
        [
          'Supabase: accounts, database and server hosting',
          'Railway: web app hosting',
          'RevenueCat, with Apple, Google or Stripe: subscriptions and payments',
          'Resend: invitation and service emails',
          'Google Tag Manager: website measurement on app.taskzm.com only, not in the iPhone, iPad or Android apps',
          'Apple and Google: push notification delivery',
          'Groq: only if you turn on the Enhanced AI planner',
        ],
        'People in a workspace you share can see the tasks and folders in that workspace. We may also disclose information when the law requires it, or to prevent fraud or harm.',
      ],
    },
    {
      heading: 'Security',
      blocks: [
        'Data is encrypted in transit, and access is limited to your account and the workspaces you join. No system is perfectly secure, so please use a strong, unique password.',
      ],
    },
    {
      heading: 'Keeping and Deleting Your Data',
      blocks: [
        'We keep your data while your account is open. You can delete your account in the app under Settings → Profile → Delete Account. This removes your account, tasks, workspaces you own, calendar credentials and other personal data from our live systems. Copies in backups are removed within 30 days.',
        'You can withdraw consent for calendars, notifications and the Enhanced AI planner in Settings at any time.',
      ],
    },
    {
      heading: 'Your Rights',
      blocks: [
        `You can access, correct, export or delete your personal data. Contact ${PRIVACY_EMAIL} if you need help with any of these.`,
      ],
    },
    {
      heading: 'Cookies and Local Storage',
      blocks: [
        'We store only what is needed to keep you signed in and remember your preferences. We do not use advertising or third-party tracking cookies.',
      ],
    },
    {
      heading: "Children's Privacy",
      blocks: [
        'TaskZM is not intended for children under 13, and we do not knowingly collect their personal information.',
      ],
    },
    {
      heading: 'Changes to This Policy',
      blocks: [
        'If we change this policy, we will update the date above and tell you in the app about any significant change.',
      ],
    },
    {
      heading: 'Contact Us',
      blocks: [`Questions about privacy? Email ${PRIVACY_EMAIL}.`],
    },
  ],
};

export const TERMS_OF_SERVICE: LegalDocument = {
  slug: 'terms',
  title: 'Terms of Service',
  updated: 'December 28, 2026',
  sections: [
    {
      heading: 'Acceptance of Terms',
      blocks: [
        'By using TaskZM, you agree to these Terms of Service. If you do not agree, please do not use the service.',
      ],
    },
    {
      heading: 'Description of Service',
      blocks: [
        'TaskZM is a neurodivergent-friendly task management application that provides task organization, scheduling, calendar integration, planning suggestions and productivity analytics.',
      ],
    },
    {
      heading: 'User Accounts',
      blocks: [
        'You need an account to use TaskZM. You agree to:',
        [
          'Provide accurate information',
          'Keep your sign-in details secure and not share your account',
          'Tell us promptly about any unauthorized access',
          'Be responsible for activity under your account',
        ],
      ],
    },
    {
      heading: 'Subscription Plans',
      blocks: [
        'Free includes:',
        describeFeatures(FREE_TIER_FEATURES),
        `Pro Monthly (${DEFAULT_MONTHLY_PRICE} per month in the US) includes:`,
        describeFeatures(PRO_MONTHLY_FEATURES),
        `Pro Yearly (${DEFAULT_YEARLY_PRICE} per year in the US) includes:`,
        describeFeatures(PRO_YEARLY_FEATURES),
        'Prices vary by country. The price shown when you subscribe is the price you pay.',
      ],
    },
    {
      heading: 'Payment and Renewal',
      blocks: [
        'Subscriptions renew automatically for the same period unless you cancel. App Store purchases are charged to your Apple Account when you confirm, and renew unless cancelled at least 24 hours before the current period ends.',
        'Manage or cancel an App Store or Google Play subscription in that store’s account settings, and a web subscription in TaskZM Settings. Deleting your TaskZM account does not cancel a store subscription.',
      ],
    },
    {
      heading: 'Cancellation and Refunds',
      blocks: [
        'If you cancel, Pro stays active until the end of the current billing period. Apple and Google handle refunds for purchases made in their stores. For annual subscriptions bought on the web, we offer prorated refunds within 7 days of purchase.',
      ],
    },
    {
      heading: 'Acceptable Use',
      blocks: [
        'You agree not to:',
        [
          'Use the service for anything illegal',
          'Try to gain unauthorized access to our systems or other accounts',
          'Interfere with the service or upload malicious code',
          'Abuse or harass other users or our support team',
          'Reverse engineer or copy the application',
        ],
      ],
    },
    {
      heading: 'Calendar Integration',
      blocks: [
        'When you connect a calendar, you allow TaskZM to access it for syncing. You can remove that permission at any time in Settings.',
      ],
    },
    {
      heading: 'Your Data',
      blocks: [
        'You own the content you create. You can delete it, or your whole account, in Settings at any time. Our Privacy Policy explains how data is handled and deleted.',
      ],
    },
    {
      heading: 'Automatic Suggestions',
      blocks: [
        'Schedules and planner suggestions may be incomplete or wrong. Please review them before relying on them.',
      ],
    },
    {
      heading: 'Availability',
      blocks: [
        'We work to keep TaskZM available, but maintenance, updates or technical problems may interrupt it.',
      ],
    },
    {
      heading: 'Intellectual Property',
      blocks: [
        'TaskZM and its original content, features and functionality are owned by TaskZM and protected by intellectual property laws.',
      ],
    },
    {
      heading: 'Limitation of Liability',
      blocks: [
        'TaskZM is provided "as is" without warranties. To the extent the law allows, we are not liable for indirect, incidental, special or consequential damages from your use of the service, including data loss or missed tasks.',
      ],
    },
    {
      heading: 'Termination',
      blocks: [
        'You may close your account at any time. We may suspend or close accounts that break these terms.',
      ],
    },
    {
      heading: 'Changes to Terms',
      blocks: [
        'We may update these terms and will tell you about significant changes by email or in the app. Continuing to use TaskZM after a change means you accept it.',
      ],
    },
    {
      heading: 'Governing Law',
      blocks: ['These terms are governed by applicable law, and disputes will be resolved in the appropriate courts.'],
    },
    {
      heading: 'Contact',
      blocks: [`Questions about these terms? Email ${SUPPORT_EMAIL}.`],
    },
  ],
};

export const SUPPORT_PAGE: LegalDocument = {
  slug: 'support',
  title: 'Support',
  sections: [
    {
      heading: 'Contact us',
      blocks: [`Email ${SUPPORT_EMAIL} with your question. Tell us your device and app version (Settings → About) if something is not working.`],
    },
    {
      heading: 'Cancel or change a subscription',
      blocks: [
        'App Store: open the Settings app on your iPhone or iPad, tap your name, then Subscriptions.',
        'Google Play: open the Play Store, tap your profile picture, then Payments & subscriptions.',
        'Web: sign in to TaskZM and open Settings → Subscription.',
      ],
    },
    {
      heading: 'Restore a purchase',
      blocks: ['Open the plans screen in TaskZM and tap Restore Purchases, using the same store account you bought with.'],
    },
    {
      heading: 'Delete your account',
      blocks: ['In TaskZM, open Settings → Profile → Delete Account. Cancel any store subscription separately.'],
    },
    {
      heading: 'Reset your password',
      blocks: ['On the sign-in screen, tap Forgot password and follow the link we email you.'],
    },
  ],
};

export const LEGAL_PAGES: readonly LegalDocument[] = [PRIVACY_POLICY, TERMS_OF_SERVICE, SUPPORT_PAGE];

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const linkEmails = (html: string): string =>
  html.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (email) => `<a href="mailto:${email}">${email}</a>`);

const renderText = (text: string): string => linkEmails(escapeHtml(text));

/** Render a document as a standalone page that works without JavaScript. */
export function renderLegalPage(page: LegalDocument): string {
  const sections = page.sections
    .map(({ heading, blocks }) => {
      const body = blocks
        .map((block) =>
          typeof block === 'string'
            ? `<p>${renderText(block)}</p>`
            : `<ul>${block.map((item) => `<li>${renderText(item)}</li>`).join('')}</ul>`,
        )
        .join('\n');
      return `<section>\n<h2>${escapeHtml(heading)}</h2>\n${body}\n</section>`;
    })
    .join('\n');
  const links = LEGAL_PAGES.filter((other) => other !== page)
    .map((other) => `<a href="/${other.slug}">${escapeHtml(other.title)}</a>`)
    .join(' ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(page.title)} | TaskZM</title>
<style>
:root { color-scheme: light dark; }
body { margin: 0 auto; max-width: 42rem; padding: 2rem 1.25rem 4rem; font: 1rem/1.6 system-ui, sans-serif; }
h1 { line-height: 1.2; margin-bottom: 0.25rem; }
h2 { font-size: 1.125rem; margin: 2rem 0 0.5rem; }
footer { display: flex; gap: 1.5rem; margin-top: 3rem; }
</style>
</head>
<body>
<header>
<a href="/">TaskZM</a>
<h1>${escapeHtml(page.title)}</h1>
${page.updated ? `<p>Last updated: ${escapeHtml(page.updated)}</p>` : ''}
</header>
<main>
${sections}
</main>
<footer>${links}</footer>
</body>
</html>
`;
}
