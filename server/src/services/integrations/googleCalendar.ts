export interface GoogleCalendarEventPayload {
  accessToken: string;
  calendarId?: string;
  title: string;
  notes?: string | null;
  dueDate?: string | null; // YYYY-MM-DD
  dueTime?: string | null; // HH:mm or HH:mm:ss
  timeZone?: string;
}

export interface GoogleCalendarEventResult {
  success: boolean;
  eventId: string;
  url: string;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().split('T')[0];
}

function buildEventWindow(dueDate?: string | null, dueTime?: string | null, timeZone?: string) {
  const tz = timeZone || 'UTC';
  const targetDate =
    dueDate && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
      ? dueDate
      : new Date(Date.now() + 86400000).toISOString().split('T')[0];

  if (dueTime && /^\d{2}:\d{2}/.test(dueTime)) {
    const [hStr, mStr] = dueTime.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    const startIso = `${targetDate}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;

    // Default 30-minute reminder block
    const endTotalMins = h * 60 + m + 30;
    const endDayOffset = Math.floor(endTotalMins / (24 * 60));
    const endMinsInDay = endTotalMins % (24 * 60);
    const endH = Math.floor(endMinsInDay / 60);
    const endM = endMinsInDay % 60;
    const endDate = endDayOffset > 0 ? addDays(targetDate, endDayOffset) : targetDate;
    const endIso = `${endDate}T${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}:00`;

    return {
      start: { dateTime: startIso, timeZone: tz },
      end: { dateTime: endIso, timeZone: tz },
    };
  }

  // All-day event when no specific time is set
  return {
    start: { date: targetDate },
    end: { date: addDays(targetDate, 1) },
  };
}

/**
 * Creates a Google Calendar event on the user's connected calendar.
 */
export async function pushToGoogleCalendar(
  payload: GoogleCalendarEventPayload
): Promise<GoogleCalendarEventResult> {
  if (!payload.accessToken) {
    throw new Error(
      'Google Calendar is not connected yet. Click "Connect Google Calendar" in Settings.'
    );
  }

  const calendarId = encodeURIComponent(payload.calendarId || 'primary');
  const windowFields = buildEventWindow(payload.dueDate, payload.dueTime, payload.timeZone);

  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${payload.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: payload.title.slice(0, 250),
        description: payload.notes
          ? `${payload.notes}\n\nCreated from your Work Journal reminders.`
          : 'Created from your Work Journal reminders.',
        ...windowFields,
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Google Calendar API error (${response.status}): ${errText || response.statusText}`
    );
  }

  const created = (await response.json()) as { id: string; htmlLink: string };
  return {
    success: true,
    eventId: created.id,
    url: created.htmlLink,
  };
}
