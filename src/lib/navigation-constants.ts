import { MINUTES_PER_HOUR } from './business-constants';
/**
 * Navigation UI Text Constants
 * Centralized text strings for navigation components (BottomNav, AppSidebar)
 */

export const NAVIGATION_UI_TEXT = {
  today: 'Today',
  home: 'Home',
  week: 'Week',
  inbox: 'Inbox',
  settings: 'Settings',
  dashboard: 'Dashboard',
  notifications: 'Notifications',
  todayAgenda: 'Today Agenda',
  folders: 'Folders',
  team: 'Team',
  analytics: 'Analytics',
  archive: 'Archive',
  ai: 'Scheduler',
  timeline: 'Timeline',
  calendar: 'Calendar',
  aiPlan: 'Schedule',
} as const;

export const AI_PANEL_OPEN_EVENT = 'taskzm-open-ai';
/** Focus the planner chat composer (desktop chat column). */
/** Opens the "Reset my day" dialog. */
export const DAY_RESET_OPEN_EVENT = 'taskzm-day-reset-open';
export const PLANNER_COMPOSER_FOCUS_EVENT = 'taskzm-planner-focus';

export const AI_PANEL_UI_TEXT = {
  sheetDescription: 'Auto-schedule new tasks or re-plan existing ones.',
  prompt: 'What should the scheduler do?',
  schedule: {
    title: 'Schedule new tasks',
    description: (count: number) =>
      `${count} open task${count === 1 ? '' : 's'} without a time. The scheduler finds a slot for each one.`,
    byPriority: 'Urgent tasks are placed first.',
    nothingToSchedule: 'Every open task already has a time.',
    settingOff: 'Scheduling open tasks is turned off in Settings.',
    periodLabel: 'Plan across',
    action: (count: number) => `Schedule ${count} task${count === 1 ? '' : 's'}`,
  },
  reschedule: {
    title: 'Reschedule planned tasks',
    description: 'Move tasks that already have a time to better slots, for example after a busy day.',
    rangeLabel: 'Pick what to re-plan',
  },
  disabled: (count: number) =>
    `Auto scheduling is off. Turn it on in Settings to plan your ${count} open task${count === 1 ? '' : 's'}.`,
  footnote: 'The scheduler uses priority, due dates, your working hours, and calendar events.',
  periods: { day: 'Today', week: 'Week', twoWeeks: '2 weeks', month: 'Month' },
  rescheduleRanges: { day: 'A day', week: 'A week', month: 'A month' },
} as const;

export const SCHEDULE_RESULT_UI_TEXT = {
  title: (count: number) =>
    count > 0 ? `Scheduled ${count} task${count === 1 ? '' : 's'}` : 'No tasks could be scheduled',
  description: 'Times follow your category hours, daily hour limit, and calendar events.',
  unscheduledHeading: (count: number) => `${count} task${count === 1 ? '' : 's'} still need a time`,
  reasons: {
    dailyLimit: (hours: number) => `Adding it would go over your ${hours}h daily limit on every allowed day.`,
    noCategorySlot: (category: string | null) =>
      category
        ? `No free time inside ${category} hours on the days allowed for ${category} tasks.`
        : 'No free time on any day in the next two weeks.',
  },
  fixHint: 'To fit more, raise the daily hour limit or widen category hours in Settings, or schedule these by hand.',
  done: 'Done',
} as const;

export const MOBILE_HOME_UI_TEXT = {
  tabs: {
    schedule: 'Schedule',
    unfinished: 'Unfinished',
    toPlace: 'To place',
    overview: 'Overview',
    upcoming: 'Upcoming',
    open: 'Open',
  },
  greetingHello: 'Hello',
  greetingMorning: 'Good morning',
  greetingAfternoon: 'Good afternoon',
  greetingEvening: 'Good evening',
  summaryUnfinished: 'Unfinished',
  summaryToPlace: 'To place',
  summaryScheduledToday: 'Scheduled today',
  summaryDone: 'Done',
  activityTitle: 'Activity',
  upcomingTitle: 'Upcoming',
  upNext: 'Up next',
  calendarTag: 'Calendar',
  allDay: 'All day',
  needsTime: 'Needs a time',
  notScheduled: 'Not scheduled',
  previousDay: 'Previous day',
  nextDay: 'Next day',
  today: 'Today',
  previousWeek: 'Previous week',
  nextWeek: 'Next week',
  currentWeek: 'Current week',
  upcomingWeek: 'Upcoming week',
  weekEmpty: 'Nothing scheduled.',
  scheduleAction: 'Place open tasks',
  scheduleHint: 'Gives a time to tasks that are not on the calendar yet.',
  unfinishedTitle: 'Still open',
  unfinishedEmpty: 'Nothing unfinished. Completed work stays off this page.',
  unfinishedHint: 'These tasks were not finished. Pick one next step.',
  statusOverdue: 'Still open',
  statusPastSlot: 'Past its time',
  statusRolled: 'Rolled over',
  actionDone: 'Done',
  actionToday: 'Today',
  actionReschedule: 'Reschedule',
  toPlaceEmpty: 'Nothing waiting to be placed.',
  toPlaceHint: 'Tasks with no time yet. Place them with the scheduler.',
  toPlaceAction: 'Place these tasks',
  scheduling: 'Placing…',
  rescheduled: 'Placed on your schedule',
  movedToday: 'Moved to today',
  markedDone: 'Marked done',
  noSlot: 'No open time was found. Try again from Settings hours.',
  aiPro: 'Auto Scheduling is a Pro feature',
  aiDisabled: 'Auto Scheduling is disabled',
  aiDisabledDetail: 'Enable auto scheduling in Settings to use this feature.',
} as const;

export type PlannerRescheduleRange = 'day' | 'week' | 'month';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Copy for the AI-first planner (timeline, calendar, and chat columns). */
export const MINI_PROJECT_TEXT = {
  stepOf: (title: string, step: number, steps: number) => `${title} · step ${step} of ${steps}`,
  progress: (done: number, total: number) => `${done} of ${total} steps done`,
  noTime: 'No time yet',
  done: 'Done',
  created: (title: string, steps: number) => `"${title}" added in ${plural(steps, 'step')}`,
} as const;

/** Read out for the flag on urgent and high tasks. */
export const TASK_PRIORITY_FLAG_LABEL = { urgent: 'Urgent', high: 'High priority' } as const;

export const PLANNER_UI_TEXT = {
  monthPlan: {
    label: 'Plan the month',
    done: (done: number, total: number) => `${done} of ${total} done`,
    left: (time: string) => `${time} still planned`,
    allDone: 'Everything planned is done.',
    nothingYet: 'Nothing planned yet',
    unplaced: 'Needs a day',
    stillOpen: 'Still open from earlier',
    dragHint: 'Drag a task onto a day to plan it.',
    tapHint: (day: string) => `Tap + to add a task to ${day}.`,
    pickDayHint: 'Pick today or a later day to add these to it.',
    planOn: (task: string, day: string) => `Plan ${task} on ${day}`,
    planned: (task: string, when: string) => `${task} planned for ${when}`,
    noRoom: (task: string) => `No free time left that day for ${task}. Try another day.`,
    add: 'Add',
    dayIsFree: 'Nothing planned. This day is free.',
    nothingWasPlanned: 'Nothing was planned this day.',
    allPlaced: 'Every task has a day.',
    addOn: (day: string) => `Add a task on ${day}`,
    booked: (time: string) => `${time} of tasks planned`,
    full: 'Full',
    more: (count: number) => `+${count} more`,
    less: 'Show less',
  },
  timeline: {
    eyebrow: 'My workspace',
    title: 'Upcoming',
    upNext: 'Up next',
    nothingNext: 'Nothing scheduled next',
    nothingNextHint: 'Tell the planner what you need to do.',
    thisWeek: 'This week',
    nextWeek: 'Next week',
    inWeeks: (weeks: number) => `In ${weeks} weeks`,
    needsTime: 'Needs a time',
    stillOpen: (count: number) => `${count} still open`,
    resetPrompt: 'Day not going to plan?',
    resetDay: 'Reset my day',
    later: 'Later',
    planWithAi: 'Auto-schedule',
    empty: 'Your timeline is clear.',
    markDone: (title: string) => `Mark "${title}" done`,
    markOpen: (title: string) => `Mark "${title}" not done`,
  },
  dayReset: {
    title: 'Reset my day',
    description: 'How much do you have in you today? Nothing changes until you confirm.',
    levels: { low: 'A little', some: 'Some', plenty: 'Plenty' },
    capacity: (time: string) => `About ${time}`,
    planning: 'Finding a gentler plan…',
    nothing: 'Nothing needs to move. Your day is clear.',
    today: 'Staying today',
    later: 'Moving to another day',
    inbox: 'Waiting in your Inbox',
    afterDueDate: 'After its due date',
    cancel: 'Not now',
    confirm: 'Use this plan',
    saving: 'Saving…',
    doneTitle: 'Your day is reset',
    doneBody: 'Everything else has a place, so you can let it go for today.',
    undo: 'Undo',
    close: 'Close',
    failed: 'That didn’t work. Please try again.',
  },
  calendar: {
    eyebrowWeek: 'This week',
    eyebrowMonth: '30-day focus',
    previous: 'Previous',
    next: 'Next',
    today: 'Today',
    week: 'Week',
    month: 'Month',
    viewLabel: 'Calendar view',
    agendaEyebrow: (isToday: boolean, isTomorrow = false) => (isToday ? 'Today' : isTomorrow ? 'Tomorrow' : 'Agenda'),
    taskCount: (count: number) => plural(count, 'item'),
    steps: (done: number, total: number) => `${done} of ${total} steps`,
    emptyTitle: 'Nothing planned',
    emptyHint: 'Ask the planner to fill this day.',
  },
  chat: {
    title: 'Auto Scheduler',
    stagesLabel: 'How it works',
    stages: { dump: 'Dump', check: 'Check', save: 'Save' },
    plannerName: 'Auto Scheduler',
    you: 'You',
    askTitle: 'Or ask me for something',
    suggestions: [
      'What is on today?',
      'Schedule my inbox',
    ],
    openTask: 'Open task',
    draftsTitle: 'Here is how I sorted it',
    draftsHint: 'Nothing is saved yet. Tap anything to change it.',
    accept: 'Accept',
    skip: 'Skip',
    acceptAll: (count: number) => `Accept all ${count}`,
    priorityLabels: { urgent: 'Urgent', high: 'High', medium: 'Medium', low: 'Low' },
    categoryLabels: { work: 'Work', personal: 'Personal', projects: 'Projects' },
    skipAll: 'Skip all',
    composerPlaceholder: 'Ask, or change a task…',
    answerPlaceholder: 'Type your answer…',
    send: 'Send',
    voiceStart: 'Dictate',
    voiceStop: 'Stop dictation',
    footer: 'On-device planner',
    footerEnhanced: 'Enhanced AI planner',
    thinking: 'Sorting…',
    clear: 'Clear chat',
    dueOn: (day: string) => `Due ${day}`,
    estimate: (minutes: number) =>
      minutes >= MINUTES_PER_HOUR ? `${Number((minutes / MINUTES_PER_HOUR).toFixed(1))}h` : `${minutes}m`,
  },
  /** Moves tasks that already have a time, as opposed to sorting new thoughts. */
  reschedule: {
    title: 'Reschedule',
    hint: "New times for what's planned",
    rangeLabel: 'What to reschedule',
    ranges: { day: 'Today', week: 'This week', month: 'This month' } as Record<PlannerRescheduleRange, string>,
    move: (count: number) => `Reschedule ${plural(count, 'task')}`,
    nothing: {
      day: 'Nothing planned today',
      week: 'Nothing planned this week',
      month: 'Nothing planned this month',
    } as Record<PlannerRescheduleRange, string>,
    behind: 'Running behind?',
    resetDay: 'Reset my day',
  },
  /** Where the user unloads their head. Deliberately not worded or styled like a task field. */
  thoughts: {
    title: 'Thought dump',
    hint: "Empty your head here. Messy is fine, and it doesn't have to be a task.",
    placeholder: "The car is making that noise again, mom's birthday is soon and I have no plan, should really redo my website, pay the electric bill…",
    promise: "I'll sort it, turn the bigger things into mini projects, and check with you before anything is saved.",
    sort: 'Sort my thoughts',
    open: 'Dump more thoughts',
    close: 'Back to chat',
    setAsideTitle: 'Set aside',
    setAsideHint: "These didn't sound like something to do.",
    makeTask: 'Make it a task',
    dismiss: 'Dismiss',
  },
  draftCard: {
    task: 'Task',
    project: 'Mini project',
    editTitle: 'Edit title',
    suggestedTime: (when: string) => `Suggested: ${when}`,
    findingTime: 'Finding a time…',
    noTime: 'No open time found. Pick one',
    pickTime: 'Pick a time',
    inboxOnly: 'Inbox, no time yet',
    timeLabel: 'Day and time',
    anotherDay: 'Try another day',
    findTime: 'Find me a time',
    leaveInInbox: 'Leave it in the Inbox',
    overlaps: (title: string) => `Overlaps "${title}"`,
    afterDue: 'After the due date',
    priority: 'Priority',
    duration: 'How long',
    category: 'Category',
    noCategory: 'No category',
    due: 'Due date',
    removeDue: 'Remove due date',
    note: 'Note',
    steps: 'Steps',
    step: (index: number) => `Step ${index}`,
    newStep: 'Add a step',
    removeStep: (title: string) => `Remove step: ${title}`,
    stepTime: (title: string, when: string) => `Time for ${title}: ${when}`,
    stepLength: (title: string) => `How long: ${title}`,
    spreadOver: (first: string, last: string) => (first === last ? `All on ${first}` : `${first} to ${last}`),
    totalLength: (length: string) => `${length} in total`,
    spreadPending: 'Times for each step',
    startOn: 'Start on or after',
    spreadSteps: 'Spread steps across days',
    oneBlock: 'Do it in one block',
    outOfOrder: 'Before the step above it',
    makeProject: 'Break into steps',
    makeTask: 'Make it one task',
  },
  questions: {
    eyebrow: (index: number, total: number) => (total > 1 ? `Quick check ${index} of ${total}` : 'Quick check'),
    skip: 'Skip',
    skipAll: 'No more questions',
    topic: (title: string) => `"${title}" is on your mind. What do you need to do about it?`,
    steps: (title: string, kind: 'build' | 'event' | 'launch' | 'move' | 'general') =>
      `"${title}" sounds like more than one step, so I made it a mini project. ${
        kind === 'build'
          ? 'Do these steps fit, or which pages, features or parts does it need?'
          : kind === 'event'
            ? 'Do these steps fit, or what else needs sorting out?'
            : kind === 'launch'
              ? 'Do these steps fit, or what has to be ready before it goes out?'
              : kind === 'move'
                ? 'Do these steps fit, or which rooms or areas are involved?'
                : 'Do these steps fit, or what does it really involve?'
      }`,
    deadline: (title: string) => `Does "${title}" need to be done by a certain day?`,
    values: { keep: 'Keep it as is', notTask: 'Not a task' },
    replies: {
      topic: [
        { label: 'Keep it as is', value: 'Keep it as is' },
        { label: 'Not a task', value: 'Not a task' },
      ],
      steps: [
        { label: 'Steps look right', value: 'Looks good' },
        { label: "It's just one task", value: "It's just one task" },
      ],
      deadline: [
        { label: 'Within a week', value: 'in 7 days' },
        { label: 'Within a month', value: 'in 30 days' },
        { label: 'No deadline', value: 'No deadline' },
      ],
    },
    sortOut: (title: string) => `Sort out ${title.charAt(0).toLowerCase()}${title.slice(1)}`,
    about: (title: string) => `About: ${title}.`,
    kept: (title: string) => `Okay, "${title}" stays as it is.`,
    dropped: (title: string) => `Got it, I let "${title}" go.`,
    clarified: (title: string) => `Got it. I made that "${title}".`,
    becameProject: (title: string, steps: number) => `That's ${plural(steps, 'step')}, so "${title}" is a mini project now.`,
    noted: (title: string) => `Good to know. I added that as a note on "${title}".`,
    singleTask: (title: string) => `Okay, "${title}" is one task.`,
    stepsKept: (steps: number) => `Great, keeping ${steps === 1 ? 'that step' : `those ${steps} steps`}.`,
    stepsSet: (steps: number) => `Updated. It has ${plural(steps, 'step')} now.`,
    stepsAgain: 'List the steps separated by commas, say "add…" or "remove…" to change one, or tap a choice.',
    noDeadline: 'No deadline, no pressure.',
    deadlineSet: (day: string) => `Due ${day}. I'll look for a time before then.`,
    deadlineAgain: 'I didn\'t catch a date. Try "Nov 15", "next Friday" or "in 10 days", or tap "No deadline".',
    done: "That's all I wanted to check. Change anything you like, then accept what you want to keep.",
    stopped: 'No more questions. Everything is still here to change or accept.',
  },
  replies: {
    draftPriority: (title: string, priority: string) => `"${title}" is ${priority} priority now.`,
    draftTime: (title: string, when: string) => `"${title}" is set for ${when}.`,
    draftDay: (title: string, day: string) => `I'll look for a time for "${title}" on ${day}.`,
    draftDuration: (title: string, estimate: string) => `"${title}" will get ${estimate}.`,
    draftSteps: (title: string, steps: number) => `"${title}" has ${plural(steps, 'step')} now.`,
    draftInbox: (title: string) => `"${title}" will go to your Inbox without a time.`,
    drafted: (count: number, projects = 0) =>
      [
        count === 1
          ? projects === 1
            ? 'That sounds like a mini project, so I broke it into steps.'
            : "Here's that as a task."
          : `I made ${plural(count, 'task')} out of that.`,
        count > 1 && projects > 0 ? `${projects === 1 ? '1 is' : `${projects} are`} big enough to be ${projects === 1 ? 'a mini project' : 'mini projects'} with steps.` : '',
        `Check the details, then accept ${count === 1 ? 'it' : 'what you want to keep'}.`,
      ]
        .filter(Boolean)
        .join(' '),
    nothingFound: "I couldn't find any tasks in that. Try one task per line.",
    smallTalk: 'I\'m here. Tell me what you need to get done, or ask me to change a task, like "move the report to Friday" or "I finished the invoice".',
    contextOnly:
      "That reads like context rather than a task, so I didn't add anything. Tell me what you want to do about it, or put it all in the thought dump and I'll sort it.",
    skippedContext: (count: number) => `I left out ${plural(count, 'line')} that read like context, not tasks.`,
    alreadyOnList: (title: string) => `"${title}" is already on your list, so I didn't add it again.`,
    dayReset: 'Let\'s make today smaller. Pick how much you have in you.',
    notesAdded: (title: string) => `Added that note to "${title}".`,
    enhancedUnavailable: "Enhanced AI isn't reachable right now, so I used the on-device planner.",
    thoughtsSorted: ({ tasks, projects, setAside, duplicates }: { tasks: number; projects: number; setAside: number; duplicates: number }) =>
      [
        tasks + projects === 0
          ? "I didn't hear anything you need to do in that."
          : `I heard ${[tasks > 0 ? plural(tasks, 'task') : '', projects > 0 ? plural(projects, 'mini project') : ''].filter(Boolean).join(' and ')}.`,
        setAside === 0 ? '' : `I set aside ${plural(setAside, 'thought')} that didn't sound like something to do.`,
        duplicates === 0 ? '' : `${plural(duplicates, 'task')} ${duplicates === 1 ? 'was' : 'were'} already on your list, so I left ${duplicates === 1 ? 'it' : 'them'} out.`,
      ]
        .filter(Boolean)
        .join(' '),
    scheduledOne: (title: string, when: string) => `Booked "${title}" for ${when}.`,
    addedToInbox: (title: string) => `Added "${title}" to your Inbox. It needs a time.`,
    projectBooked: (title: string, steps: number, first: string, last: string) =>
      `Booked ${plural(steps, 'step')} of "${title}", from ${first} to ${last}.`,
    projectStarts: (title: string, when: string) => `"${title}" starts ${when} now. I'll fit the other steps in after that.`,
    scheduledMany: (count: number) => `Booked ${plural(count, 'task')} into open slots.`,
    unplaced: (count: number) =>
      `${plural(count, 'task')} didn't fit inside your daily hours and stayed in the Inbox.`,
    sentToInbox: (count: number) => `${plural(count, 'task')} went to your Inbox without a time, as you asked.`,
    inboxEmpty: 'Every open task already has a time.',
    rescheduled: (count: number, range: PlannerRescheduleRange) =>
      `Rebalanced ${plural(count, 'task')} across the ${range === 'day' ? 'day' : range === 'week' ? 'week' : 'month'}.`,
    nothingToReschedule: (range: PlannerRescheduleRange) =>
      `There's nothing scheduled this ${range} to move.`,
    aiUnavailable: 'Auto scheduling is off or not on your plan, so new tasks go to the Inbox.',
    failed: 'Something went wrong while planning. Please try again.',
    taskNotFound: (ref: string) => `I couldn't find a task matching "${ref}".`,
    noTaskInFocus: 'Which task? Tell me its name.',
    ambiguous: (titles: string[]) => `Which one did you mean: ${titles.map((title) => `"${title}"`).join(', ')}?`,
    noPermission: "You don't have permission to edit tasks here.",
    found: (parts: { title: string; when: string | null; details: string[] }) =>
      [`Found "${parts.title}".`, parts.when ? `It's planned for ${parts.when}.` : 'It needs a time.', parts.details.join(' · ')]
        .filter(Boolean)
        .join(' '),
    pomodoroStarted: (title: string, minutes: number) => `Focus timer started for "${title}" (${minutes} min).`,
    pomodoroUnavailable: 'The focus timer is not on your plan.',
    pomodoroDone: (title: string) => `"${title}" is already done. Reopen it first to focus on it.`,
    subtasksAdded: (count: number, title: string) => `Added ${plural(count, 'subtask')} to "${title}".`,
    brokenDown: (steps: string[], title: string) =>
      `Broke "${title}" into ${plural(steps.length, 'subtask')}: ${steps.join(', ')}. Start with just the first one.`,
    noBreakdown: (title: string) =>
      `"${title}" reads like a single step. To split it, list the steps: "break ${title} into step one, step two".`,
    alreadyBrokenDown: (title: string) => `"${title}" already has those subtasks.`,
    tagsAdded: (tags: string[], title: string) => `Tagged "${title}" with ${tags.map((tag) => `#${tag}`).join(', ')}.`,
    tagsCreated: (tags: string[]) => `Created ${tags.map((tag) => `#${tag}`).join(', ')}.`,
    tagsExist: (tags: string[]) => `${tags.map((tag) => `#${tag}`).join(', ')} already exist.`,
    assigned: (title: string, name: string) => `Assigned "${title}" to ${name}.`,
    alreadyAssigned: (title: string, name: string) => `"${title}" is already assigned to ${name}.`,
    memberNotFound: (name: string) => `I couldn't find a team member called "${name}".`,
    noTeam: 'Add people in Team first, then I can assign tasks to them.',
    duplicated: (title: string, when: string | null) =>
      when ? `Duplicated "${title}" and booked the copy for ${when}.` : `Duplicated "${title}". The copy is in your Inbox.`,
    unscheduled: (title: string) => `Moved "${title}" back to the Inbox.`,
    renamed: (from: string, to: string) => `Renamed "${from}" to "${to}".`,
    durationSet: (title: string, estimate: string) => `"${title}" now takes ${estimate}.`,
    prioritySet: (title: string, priority: string) => `Set "${title}" to ${priority} priority.`,
    completed: (title: string) => `Marked "${title}" done.`,
    alreadyDone: (title: string) => `"${title}" is already done.`,
    moved: (title: string, when: string) => `Moved "${title}" to ${when}.`,
    overlaps: (title: string) => `Heads up: that overlaps "${title}".`,
    movedOffEvent: (title: string) => `"${title}" is on your calendar then, so I used the next free time.`,
    noSlotThatDay: (title: string, day: string) =>
      `There's no open time for "${title}" on ${day} within your hours. Give me a time, like "${day} 4pm".`,
    summary: (parts: { today: number; next: string | null; inbox: number; weekHours: number }) =>
      [
        parts.today === 0 ? 'Nothing is scheduled for today.' : `You have ${plural(parts.today, 'task')} today.`,
        parts.next ? `Up next: ${parts.next}.` : '',
        parts.inbox > 0 ? `${plural(parts.inbox, 'task')} in the Inbox still need a time.` : 'Your Inbox is clear.',
        `About ${parts.weekHours}h planned this week.`,
      ].filter(Boolean).join(' '),
  },
  settings: {
    enhancedTitle: 'Enhanced AI planner',
    enhancedDescription:
      'Use a cloud AI model to understand planner messages and brain dumps. When on, what you type there, plus the titles, dates and subtasks of your open tasks, is sent to our AI provider (currently Groq) to work out what you mean. Off by default.',
    enhancedNotConfigured: 'Not available on this server yet.',
  },
} as const;
