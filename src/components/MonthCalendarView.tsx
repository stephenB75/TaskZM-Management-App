import React, {
  useMemo,
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { motion } from "motion/react";
import { calendarEventColorStyle } from "../lib/calendar-event-color";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { useIsMobile } from "./ui/use-mobile";
import { CSS } from "@dnd-kit/utilities";
import { useTasks } from "../contexts/TaskContext";
import { useAI } from "../contexts/AIContext";
import { useAuth } from "../contexts/AuthContext";
import { useCalendar } from "../contexts/CalendarContext";
import { useCalendarEventsByDate, type CalendarEvent } from "../hooks/useCalendarEvents";
// Icons migrated to Icon component
import { Icon } from "./Icon";
import { Button } from "./ui/button";
import { ScrollArea } from "./ui/scroll-area";
import { cn, prepareTaskForDialog, parseCalendarEventTime, getDateString, isSeriesBaseTask, hasSeriesOccurrenceForDate, dedupeTasksForDay, dateStringToLocalDate, getTaskSortTimeOnDay, getCalendarEventSortTimeOnDay, compareChronologicalItemsOnDay, getWeekStart, formatShortClockTime } from "../lib/utils";
import { isDateInRecurrence } from "../lib/recurrence";
import { TaskDialog } from "./TaskDialog";
import { toast } from '../lib/toast-wrapper';
import { DAYS_IN_WEEK, MINUTES_PER_HOUR, RECURRENCE_OCCURRENCE_ID_SUFFIX_COMPLETED, RECURRENCE_OCCURRENCE_ID_SUFFIX_SUBTASKS, RECURRENCE_SERIES_OCCURRENCE_SEPARATOR } from "../lib/business-constants";
import { ICON_SIZE_LG, MAIN_BG_GRADIENT_CLASS, MOBILE_PADDING_BOTTOM, PANEL_PADDING_BOTTOM, PLANNER_LAYOUT } from "../lib/layout-constants";
import { AI_DAILY_HOUR_OPTIONS } from "../lib/ai-config";
import { getTaskMinutes } from "../lib/daily-hours-utils";
import { isAllDayCalendarEvent, isUnfinishedTask, tasksToPlace } from "../lib/home-task-groups";
import { titleWithProject } from "../lib/mini-project";
import { PLANNER_UI_TEXT } from "../lib/navigation-constants";
import { usePermissions } from "../hooks/usePermissions";
import { useTaskColor } from "../hooks/useTaskColor";
import { MonthPlanTray } from "./planner/MonthPlanTray";
import { PhoneMonth, type PhoneMonthControls } from "./planner/PhoneMonth";
import { TaskPictureBadge, TaskPriorityFlag } from "./planner/TaskPicture";
import type { Task } from "../types";

interface MonthCalendarViewProps {
  mobileMode?: boolean;
  /** Month to show when the parent owns navigation. */
  date?: Date;
  /** Hide the built-in month header when the parent renders its own. */
  hideHeader?: boolean;
  /** Open tasks in the parent's dialog instead of the built-in one. */
  onOpenTask?: (task: Task) => void;
  /** Set on upright phones: picture tiles per day, with the picked day's list underneath. */
  phone?: PhoneMonthControls;
}

interface DayTasks {
  date: Date;
  tasks: Task[];
  isToday: boolean;
  isCurrentMonth: boolean;
}

const MONTH_TEXT = PLANNER_UI_TEXT.monthPlan;

/** One line: picture, title, then the time, which gives way to the tick circle while pointing at it. */
function DraggableMonthTask({
  task,
  onTaskClick,
  onToggleComplete,
  mobileMode = false,
}: {
  task: Task;
  onTaskClick: (task: Task) => void;
  onToggleComplete?: (task: Task) => void;
  mobileMode?: boolean;
}) {
  const isMobile = useIsMobile() || mobileMode;
  const taskColor = useTaskColor(task);
  const done = task.status === "done";
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: isMobile, // Disable drag on mobile
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: transition || "transform 250ms cubic-bezier(0.25, 0.8, 0.25, 1)",
    touchAction: isMobile ? "auto" : "none", // Allow normal touch on mobile
    ["--planner-bar" as string]: taskColor,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="planner-month-chip planner-task-chip"
      data-done={done ? "true" : undefined}
      data-dragging={isDragging ? "true" : undefined}
      data-dnd-kit-dragging={isDragging}
      data-sortable-id={task.id}
      title={titleWithProject(task)}
    >
      <button
        type="button"
        className="planner-month-chip-open"
        // Without drag, dnd-kit's attributes would announce the task as disabled.
        {...(isMobile ? {} : { ...attributes, ...listeners })}
        onClick={() => onTaskClick(task)}
      >
        <TaskPictureBadge task={task} />
        <strong>{task.title}</strong>
        <TaskPriorityFlag task={task} />
        {!mobileMode && task.scheduledDate ? <small>{formatShortClockTime(new Date(task.scheduledDate))}</small> : null}
      </button>
      {/* A finger-sized tick circle leaves no room for the title here, so on phones the whole chip opens the task. */}
      {!mobileMode && onToggleComplete ? (
        <button
          type="button"
          className="planner-block-check"
          data-done={done ? "true" : undefined}
          aria-pressed={done}
          aria-label={done ? PLANNER_UI_TEXT.timeline.markOpen(task.title) : PLANNER_UI_TEXT.timeline.markDone(task.title)}
          onClick={() => onToggleComplete(task)}
        >
          <Icon name="check-mark" size={PLANNER_LAYOUT.taskFlagPx} weight="bold" />
        </button>
      ) : null}
    </div>
  );
}

// Calendar Event Component for Month View (compact version)
interface CalendarEventData {
  id: string;
  title: string;
  start: string;
  end: string;
  location?: string;
  calendarColor?: string;
  provider: 'google' | 'apple' | 'outlook';
  isRecurring?: boolean; // Flag indicating if this is a recurring event
}

function MonthCalendarEvent({ event, mobileMode = false }: { event: CalendarEvent | CalendarEventData; mobileMode?: boolean }) {
  const allDay = isAllDayCalendarEvent(event as CalendarEvent);
  return (
    <div
      className="planner-month-chip planner-event-chip"
      style={calendarEventColorStyle(event.calendarColor)}
      title={[event.title, event.location].filter(Boolean).join(" - ")}
    >
      <span className="planner-month-chip-open">
        <Icon name="calendar" size={PLANNER_LAYOUT.iconXsPx} weight="fill" className="flex-shrink-0" />
        <strong>{event.title}</strong>
        {!mobileMode && !allDay ? <small>{formatShortClockTime(parseCalendarEventTime(event.start))}</small> : null}
      </span>
    </div>
  );
}

// Droppable Day Component
function DroppableDay({
  dayData,
  dateString,
  calendarEvents,
  onTaskClick,
  onToggleComplete,
  onAddTask,
  maxMinutes,
  isExpanded,
  onExpandToggle,
  mobileMode = false,
}: {
  dayData: DayTasks;
  dateString: string;
  calendarEvents: CalendarEventData[];
  onTaskClick: (task: Task) => void;
  onToggleComplete?: (task: Task) => void;
  onAddTask?: (dateString: string) => void;
  /** Task time the user wants in a day at most; fills the day's bar. */
  maxMinutes: number;
  isExpanded?: boolean;
  onExpandToggle?: () => void;
  mobileMode?: boolean;
}) {
  const isMobile = useIsMobile() || mobileMode;
  const { setNodeRef, isOver } = useDroppable({
    id: dateString,
    disabled: isMobile, // Disable drop on mobile
  });

  // Combine and sort tasks and events by time
  type CombinedItem = 
    | { type: 'task'; data: Task; sortTime: number }
    | { type: 'event'; data: CalendarEventData; sortTime: number };
  
  const combinedItems: CombinedItem[] = [];
  const taskList = Array.isArray(dayData.tasks) ? dayData.tasks : [];
  const referenceDay = dateStringToLocalDate(dateString);
  
  // Add tasks (normalize to column day so recurring tasks sort by time-of-day)
  for (const task of taskList) {
    combinedItems.push({ type: 'task', data: task, sortTime: getTaskSortTimeOnDay(referenceDay, task) });
  }
  
  // Add calendar events (normalize to column day for mixed chronological sort)
  for (const event of calendarEvents) {
    combinedItems.push({ type: 'event', data: event, sortTime: getCalendarEventSortTimeOnDay(referenceDay, event.start) });
  }
  
  // Sort by time (earliest first; no-time tasks last; events before tasks at same time)
  combinedItems.sort((a, b) =>
    compareChronologicalItemsOnDay(
      a.sortTime,
      b.sortTime,
      a.data.id,
      b.data.id,
    ),
  );
  
  const limit = mobileMode ? PLANNER_LAYOUT.monthVisibleItemsMobile : PLANNER_LAYOUT.monthVisibleItems;
  const remainingCount = combinedItems.length - limit;
  const visibleItems = isExpanded ? combinedItems : combinedItems.slice(0, limit);

  const bookedMinutes = taskList.reduce((sum, task) => (task.status === "done" ? sum : sum + getTaskMinutes(task)), 0);
  const isFull = bookedMinutes >= maxMinutes;
  const bookedLabel = PLANNER_UI_TEXT.chat.estimate(bookedMinutes);

  return (
    <div
      ref={setNodeRef}
      className="planner-month-day"
      data-today={dayData.isToday ? "true" : undefined}
      data-outside={dayData.isCurrentMonth ? undefined : "true"}
      data-over={isOver ? "true" : undefined}
    >
      <div className="planner-month-day-head">
        <span className="planner-month-day-number">{dayData.date.getDate()}</span>
        {!mobileMode && bookedMinutes > 0 ? (
          <small title={MONTH_TEXT.booked(bookedLabel)}>{isFull ? `${bookedLabel} · ${MONTH_TEXT.full}` : bookedLabel}</small>
        ) : null}
        {onAddTask ? (
          <button
            type="button"
            className="planner-month-add"
            aria-label={MONTH_TEXT.addOn(dayData.date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))}
            onClick={() => onAddTask(dateString)}
          >
            <Icon name="plus" size={PLANNER_LAYOUT.iconXsPx} weight="bold" />
          </button>
        ) : null}
      </div>
      <span className="planner-month-load" data-full={isFull ? "true" : undefined} aria-hidden>
        <i style={{ width: `${Math.min(bookedMinutes / maxMinutes, 1) * 100}%` }} />
      </span>

      {/* Combined Tasks and Events */}
      <SortableContext items={taskList.map((t) => t?.id).filter(Boolean)} strategy={verticalListSortingStrategy}>
        <div className="planner-month-items">
          {visibleItems.map((item) =>
            item.type === "event" ? (
              <MonthCalendarEvent key={`event-${item.data.id}`} event={item.data} mobileMode={mobileMode} />
            ) : (
              <DraggableMonthTask
                key={item.data.id}
                task={item.data}
                onTaskClick={onTaskClick}
                onToggleComplete={onToggleComplete}
                mobileMode={mobileMode}
              />
            ),
          )}
          {remainingCount > 0 && onExpandToggle ? (
            <button type="button" className="planner-month-more" aria-expanded={Boolean(isExpanded)} onClick={onExpandToggle}>
              {isExpanded ? MONTH_TEXT.less : MONTH_TEXT.more(remainingCount)}
            </button>
          ) : null}
        </div>
      </SortableContext>
    </div>
  );
}

export function MonthCalendarView({
  mobileMode = false,
  date,
  hideHeader = false,
  onOpenTask,
  phone,
}: MonthCalendarViewProps) {
  const { tasks, updateTask } = useTasks();
  const { settings: aiSettings } = useAI();
  const { canCreateTask, canEditTask } = usePermissions();
  const { accessToken } = useAuth();
  const { calendarStatus } = useCalendar();
  const [internalDate, setCurrentDate] = useState(new Date());
  const currentDate = date ?? internalDate;
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(
    null,
  );
  const [newTaskDay, setNewTaskDay] = useState<string | undefined>(undefined);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(
    new Set(),
  );
  const [calendarEventsByDate, setCalendarEventsByDate] = useState<Record<string, CalendarEventData[]>>({});
  const todayRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const calendarGridRef = useRef<HTMLDivElement>(null);

  // Fetch calendar events for the visible month using optimized hook
  const monthStartDate = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    return new Date(year, month - 1, 1);
  }, [currentDate]);

  const monthEndDate = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    return new Date(year, month + 2, 0);
  }, [currentDate]);

  const { eventsByDate: calendarEventsByDateData } = useCalendarEventsByDate(
    monthStartDate,
    monthEndDate,
    {
      enabled: !!accessToken,
      debounceMs: 300,
    }
  );

  // Convert to CalendarEventData format and update state
  useEffect(() => {
    const aggregated: Record<string, CalendarEventData[]> = {};
    
    for (const [dateKey, events] of Object.entries(calendarEventsByDateData)) {
      aggregated[dateKey] = events.map(event => ({
        id: event.id,
        title: event.title,
        start: event.start,
        end: event.end,
        location: event.location,
        provider: event.provider,
        calendarColor: event.calendarColor,
      }));
    }

    setCalendarEventsByDate(aggregated);
  }, [calendarEventsByDateData]);

  const goToPreviousMonth = () => {
    setCurrentDate((prev) => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() - 1);
      return newDate;
    });
  };

  const goToNextMonth = () => {
    setCurrentDate((prev) => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() + 1);
      return newDate;
    });
  };

  const goToToday = () => {
    setCurrentDate(new Date());
    // Scroll to today after a brief delay to ensure rendering
    setTimeout(() => {
      todayRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "center",
      });
    }, 100);
  };

  // Auto-scroll to today when component mounts or when returning to current month
  useEffect(() => {
    const today = new Date();
    const isCurrentMonth =
      currentDate.getMonth() === today.getMonth() &&
      currentDate.getFullYear() === today.getFullYear();

    if (isCurrentMonth && expandedDays.size === 0) {
      setTimeout(() => {
        todayRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
          inline: "center",
        });
      }, 300);
    }
  }, [currentDate, expandedDays.size]);

  const handleTaskClick = (task: Task) => {
    if (!task?.id) {
      toast.error('Invalid task data');
      return;
    }
    
    const safeTask = prepareTaskForDialog(task);
    if (!safeTask) {
      toast.error('Invalid task data');
      return;
    }
    
    if (onOpenTask) {
      onOpenTask(safeTask);
      return;
    }

    // Defer state updates to next frame to avoid blocking click handler
    requestAnimationFrame(() => {
      setNewTaskDay(undefined);
      setSelectedTask(safeTask);
      setDialogOpen(true);
    });
  };

  const handleAddTask = (dateString: string) => {
    setSelectedTask(null);
    // With a time, so the day is read in the user's time zone and not as midnight UTC.
    setNewTaskDay(`${dateString}T00:00:00`);
    setDialogOpen(true);
  };

  const maxMinutes = (aiSettings.maxHoursPerDay ?? AI_DAILY_HOUR_OPTIONS.FIVE_HOURS) * MINUTES_PER_HOUR;

  const handleToggleComplete = (task: Task) => {
    updateTask(task.id, {
      status: task.status === "done" ? "todo" : "done",
      completedAt:
        task.status === "done"
          ? null
          : new Date().toISOString(),
    });
  };

  const getTasksForDate = (date: Date): Task[] => {
    // Defensive check: ensure tasks is an array
    if (!Array.isArray(tasks)) {
      console.warn('getTasksForDate: tasks is not an array', tasks);
      return [];
    }

    try {
      if (!date || isNaN(date.getTime())) {
        console.warn('getTasksForDate: Invalid date', date);
        return [];
      }

      const dateString = getDateString(date);
      const sorted = tasks
        .filter((task) => {
          // Defensive check: ensure task is valid
          if (!task || typeof task !== 'object') {
            return false;
          }
          try {
            if (task.id.includes(RECURRENCE_OCCURRENCE_ID_SUFFIX_SUBTASKS)) {
              return false;
            }
            // Show base only when no occurrence for this day; hide base when an occurrence exists (no duplicate).
            if (isSeriesBaseTask(task) && hasSeriesOccurrenceForDate(tasks, task.id, dateString)) return false;
            if (!task.id.includes(RECURRENCE_SERIES_OCCURRENCE_SEPARATOR) && hasSeriesOccurrenceForDate(tasks, task.id, dateString)) return false;
            // Check if task matches this date (either exact match or recurrence pattern)
            if (!isDateInRecurrence(task, date)) return false;
            // Hide base when a completed occurrence exists for this day (show grayed occurrence only).
            if (task.recurrence && task.recurrence.type !== 'none') {
              const completedOccurrenceId = `${task.id}${RECURRENCE_OCCURRENCE_ID_SUFFIX_COMPLETED}${dateString}`;
              if (tasks.some((t) => t.id === completedOccurrenceId)) return false;
            }
            return true;
          } catch (error) {
            console.error('Error checking date in recurrence:', error, task);
            return false;
          }
        })
        .sort((a, b) => {
          try {
            // Sort by TIME OF DAY only (hours and minutes), not full timestamp
            // This is important for recurring tasks where scheduledDate is the base date
            // but we want to sort by the time they occur during the day
            const dateA = a.scheduledDate ? new Date(a.scheduledDate) : null;
            const dateB = b.scheduledDate ? new Date(b.scheduledDate) : null;
            
            if (!dateA || isNaN(dateA.getTime())) return 1;
            if (!dateB || isNaN(dateB.getTime())) return -1;
            
            // Extract time of day in minutes (hours * MINUTES_PER_HOUR + minutes)
            const timeOfDayA = dateA.getHours() * MINUTES_PER_HOUR + dateA.getMinutes();
            const timeOfDayB = dateB.getHours() * MINUTES_PER_HOUR + dateB.getMinutes();
            
            return timeOfDayA - timeOfDayB;
          } catch (error) {
            console.error('Error sorting tasks:', error, a, b);
            return 0;
          }
        });
      return dedupeTasksForDay(sorted, dateString);
    } catch (error) {
      console.error('Error in getTasksForDate:', error);
      return [];
    }
  };

  const weekStartsOnMonday = getWeekStart() === "monday";

  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    // First day of the month
    const firstDay = new Date(year, month, 1);
    // Last day of the month
    const lastDay = new Date(year, month + 1, 0);

    const weekOffset = weekStartsOnMonday ? 1 : 0;
    // Days to show from previous month
    const startDay = (firstDay.getDay() - weekOffset + DAYS_IN_WEEK) % DAYS_IN_WEEK;

    // Days to show from next month
    const endDay = DAYS_IN_WEEK - 1 - ((lastDay.getDay() - weekOffset + DAYS_IN_WEEK) % DAYS_IN_WEEK);

    const days: DayTasks[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Previous month days
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDay - 1; i >= 0; i--) {
      const date = new Date(
        year,
        month - 1,
        prevMonthLastDay - i,
      );
      days.push({
        date,
        tasks: getTasksForDate(date),
        isToday: false,
        isCurrentMonth: false,
      });
    }

    // Current month days
    for (let day = 1; day <= lastDay.getDate(); day++) {
      const date = new Date(year, month, day);
      const dateOnly = new Date(date);
      dateOnly.setHours(0, 0, 0, 0);

      days.push({
        date,
        tasks: getTasksForDate(date),
        isToday: dateOnly.getTime() === today.getTime(),
        isCurrentMonth: true,
      });
    }

    // Next month days
    for (let day = 1; day <= endDay; day++) {
      const date = new Date(year, month + 1, day);
      days.push({
        date,
        tasks: getTasksForDate(date),
        isToday: false,
        isCurrentMonth: false,
      });
    }

    return days;
  }, [currentDate, tasks, weekStartsOnMonday]);

  const monthTasks = useMemo(() => calendarDays.flatMap((day) => (day.isCurrentMonth ? day.tasks : [])), [calendarDays]);
  const { unplaced, stillOpen } = useMemo(() => {
    const now = new Date();
    const open = tasks.filter((task) => isUnfinishedTask(task, now));
    return { stillOpen: open, unplaced: tasksToPlace(tasks, open) };
  }, [tasks]);

  const monthName = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const weekDays = weekStartsOnMonday
    ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const dialog = (
    <TaskDialog
      open={dialogOpen}
      onClose={() => {
        setDialogOpen(false);
        setSelectedTask(null);
      }}
      task={selectedTask}
      initialDate={newTaskDay}
    />
  );

  if (phone) {
    return (
      <>
        <PhoneMonth
          days={calendarDays}
          weekDays={weekDays}
          eventsByDate={calendarEventsByDateData}
          monthName={currentDate.toLocaleDateString(undefined, { month: "long" })}
          monthTasks={monthTasks}
          unplaced={unplaced}
          stillOpen={stillOpen}
          maxMinutes={maxMinutes}
          controls={phone}
          onOpenTask={handleTaskClick}
          onAddTask={canCreateTask ? handleAddTask : undefined}
          canPlan={canEditTask}
        />
        {dialog}
      </>
    );
  }

  const month = (
    <div className={cn("flex flex-col", mobileMode ? "min-h-full" : "h-full", MAIN_BG_GRADIENT_CLASS)} data-month-calendar="true" data-tour="month-calendar-view">
      {/* Calendar Header - dark mode: solid dark bar with light text/icons for visibility */}
      {!hideHeader && (
      <motion.div
        className="flex-shrink-0 px-4 py-3 border-b border-primary/10 bg-white/70 dark:bg-gray-800/95 dark:border-gray-700 backdrop-blur-md"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex items-center justify-between text-foreground dark:text-gray-100">
          <div className="flex items-center gap-3">
            <Icon name="calendar" size={ICON_SIZE_LG} className="text-primary dark:text-primary" weight="duotone" />
            <h2 className="text-lg font-semibold">
              {monthName}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={goToToday}
              className="rounded-full text-xs dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-700"
            >
              Today
            </Button>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={goToPreviousMonth}
                className="h-8 w-8 rounded-full dark:text-gray-200 dark:hover:bg-white/10"
              >
                <Icon name="chevron-left" size={16} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={goToNextMonth}
                className="h-8 w-8 rounded-full dark:text-gray-200 dark:hover:bg-white/10"
              >
                <Icon name="chevron-right" size={16} />
              </Button>
            </div>
          </div>
        </div>
      </motion.div>
      )}

      {/* Calendar Grid */}
      <div className={cn("flex-1 px-1 py-2 md:p-3", mobileMode ? "flex flex-col" : "overflow-hidden")}>
        <div className={cn("w-full flex flex-col", mobileMode ? "flex-1" : "h-full")}>
          <div className={cn("flex flex-col", mobileMode ? "flex-1" : "h-full")}>
            {/* Week day headers */}
            <div className="grid grid-cols-7 gap-0 md:gap-2 mb-1 md:mb-2 flex-shrink-0 w-full">
              {weekDays.map((day) => (
                <div
                  key={day}
                  className="text-center text-[10px] md:text-sm font-medium text-muted-foreground py-1 md:py-2 w-full truncate"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar days */}
            <div className={cn("flex-1", mobileMode ? "flex flex-col" : "min-h-0")}>
              {/* On mobile, rely on parent scroll container - no ScrollArea */}
              {mobileMode ? (
                <div 
                  ref={calendarGridRef}
                  className="planner-month-grid"
                  style={{
                    paddingBottom: MOBILE_PADDING_BOTTOM, // Small visual spacing - nav bar clearance handled by spacer in App.tsx
                  }}
                >
              {calendarDays.map((dayData, index) => {
                const dateString = getDateString(dayData.date);
                return (
                  <motion.div
                    key={`${dayData.date.toISOString()}-${index}`}
                    ref={dayData.isToday ? todayRef : null}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.01 }}
                    className="min-w-0"
                  >
                    <DroppableDay
                      mobileMode
                      dayData={dayData}
                      dateString={dateString}
                      calendarEvents={calendarEventsByDate[dateString] || []}
                      onTaskClick={handleTaskClick}
                      maxMinutes={maxMinutes}
                      onToggleComplete={canEditTask ? handleToggleComplete : undefined}
                      isExpanded={expandedDays.has(dateString)}
                      onExpandToggle={() => {
                        setExpandedDays((prev) => {
                          const next = new Set(prev);
                          if (next.has(dateString)) {
                            next.delete(dateString);
                          } else {
                            next.add(dateString);
                          }
                          return next;
                        });
                      }}
                    />
                  </motion.div>
                );
              })}
                </div>
              ) : (
              <ScrollArea ref={scrollAreaRef} className="h-full w-full">
                <div 
                  ref={calendarGridRef}
                  className="planner-month-grid"
                  data-roomy="true"
                  style={{ paddingBottom: PANEL_PADDING_BOTTOM }}
                >
              {calendarDays.map((dayData, index) => {
                const dateString = getDateString(dayData.date);
                return (
                  <motion.div
                    key={`${dayData.date.toISOString()}-${index}`}
                    ref={dayData.isToday ? todayRef : null}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.01 }}
                    className="min-w-0"
                  >
                    <DroppableDay
                      dayData={dayData}
                      dateString={dateString}
                      calendarEvents={calendarEventsByDate[dateString] || []}
                      onTaskClick={handleTaskClick}
                      onAddTask={canCreateTask ? handleAddTask : undefined}
                      maxMinutes={maxMinutes}
                      onToggleComplete={canEditTask ? handleToggleComplete : undefined}
                      isExpanded={expandedDays.has(dateString)}
                      onExpandToggle={() => {
                        setExpandedDays((prev) => {
                          const next = new Set(prev);
                          if (next.has(dateString)) {
                            next.delete(dateString);
                          } else {
                            next.add(dateString);
                          }
                          return next;
                        });
                      }}
                    />
                  </motion.div>
                );
              })}
                </div>
              </ScrollArea>
            )}
            </div>
          </div>
        </div>
      </div>

      {dialog}
    </div>
  );

  if (mobileMode || !hideHeader) return month;
  return (
    <div className="planner-month-plan" data-month-calendar="true">
      {month}
      <MonthPlanTray
        monthName={currentDate.toLocaleDateString(undefined, { month: "long" })}
        monthTasks={monthTasks}
        unplaced={unplaced}
        stillOpen={stillOpen}
        onOpenTask={handleTaskClick}
      />
    </div>
  );
}
