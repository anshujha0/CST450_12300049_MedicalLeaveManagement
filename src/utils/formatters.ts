/**
 * Formats a doctor's name to ensure it has a single "Dr." prefix.
 * If the student/user already typed "Dr.", "Dr", "dr.", "dr", "Doctor.", or "Doctor",
 * it avoids duplicate prefixes like "Dr. Dr." and standardizes to "Dr. <Name>".
 */
export const formatDoctorName = (name: string): string => {
  if (!name) return '';
  const trimmed = name.trim();
  if (!trimmed) return '';

  // Regex matches single or repeated title prefixes like "Dr.", "Dr", "dr.", "dr", "Doctor.", "Doctor"
  // followed by space, dot, or end of string.
  const prefixRegex = /^(?:(?:dr\.(?:\s*|$)|doctor\.(?:\s*|$)|dr(?:\s+|$)|doctor(?:\s+|$))\s*)+/i;

  if (prefixRegex.test(trimmed)) {
    return trimmed.replace(prefixRegex, 'Dr. ');
  }

  return `Dr. ${trimmed}`;
};

/**
 * Generates an array of ISO date strings (YYYY-MM-DD) for all calendar days
 * between startDateStr and endDateStr inclusive.
 */
export const getDatesInRange = (startDateStr: string, endDateStr: string): string[] => {
  if (!startDateStr || !endDateStr) return [];
  const [sYear, sMonth, sDay] = startDateStr.split('-').map(Number);
  const [eYear, eMonth, eDay] = endDateStr.split('-').map(Number);
  if (!sYear || !sMonth || !sDay || !eYear || !eMonth || !eDay) return [];

  const current = new Date(sYear, sMonth - 1, sDay);
  const end = new Date(eYear, eMonth - 1, eDay);

  if (current > end) return [];

  const dates: string[] = [];
  while (current <= end) {
    const year = current.getFullYear();
    const month = String(current.getMonth() + 1).padStart(2, '0');
    const day = String(current.getDate()).padStart(2, '0');
    dates.push(`${year}-${month}-${day}`);
    current.setDate(current.getDate() + 1);
  }

  return dates;
};

/**
 * Formats a date string (YYYY-MM-DD) to a human-readable display string,
 * e.g., "Thu, 05 Nov 2026" or "05 Nov 2026".
 */
export const formatDisplayDate = (dateStr: string, includeDayName = true): string => {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  const date = new Date(year, month - 1, day);
  if (isNaN(date.getTime())) return dateStr;

  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeDayName ? { weekday: 'short' } : {})
  };

  return date.toLocaleDateString('en-GB', options);
};
