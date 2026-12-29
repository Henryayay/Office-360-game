const LONG_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

const SHORT_WEEKDAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
});

const SHORT_MONTH_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
});

export function formatRealLongDate(date: Date = new Date()): string {
  return LONG_DATE_FORMATTER.format(date);
}

export function formatRealTaskbarDate(date: Date = new Date()): string {
  const weekday = SHORT_WEEKDAY_FORMATTER.format(date);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const year = date.getFullYear();
  return `${weekday} ${month}/${day}/${year}`;
}

export function formatRealShortMonthDay(date: Date = new Date()): string {
  return SHORT_MONTH_DAY_FORMATTER.format(date);
}
