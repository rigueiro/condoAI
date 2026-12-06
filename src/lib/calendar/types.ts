export const CALENDAR_EVENT_KINDS = [
  "insurance-renewal",
  "certificate-validity",
  "assembly",
  "assembly-notice",
  "quota-due",
  "extraordinary-due",
  "contract-end",
  "mandate-end",
  "mandate-start",
  "works-quote",
] as const;

export type CalendarEventKind = (typeof CALENDAR_EVENT_KINDS)[number];

export type CalendarUrgency = "overdue" | "due-soon" | "scheduled";

export type CalendarEventSource =
  | "compliance"
  | "assemblies"
  | "collections"
  | "finance"
  | "operations"
  | "board"
  | "works";

export type PortfolioCalendarEvent = {
  id: string;
  kind: CalendarEventKind;
  date: string;
  time: string | null;
  condominiumId: string;
  condominiumName: string;
  title: string;
  subtitle: string | null;
  href: string;
  urgency: CalendarUrgency;
  daysUntil: number;
  source: CalendarEventSource;
  sourceId: string;
};

export type CalendarDomainFilter =
  | "all"
  | CalendarEventSource;

export const CALENDAR_DOMAIN_FILTERS: CalendarDomainFilter[] = [
  "all",
  "compliance",
  "assemblies",
  "collections",
  "finance",
  "operations",
  "board",
  "works",
];
