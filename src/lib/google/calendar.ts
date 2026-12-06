import "server-only";
import { gfetch, GoogleApiError } from "./auth";

const BASE = "https://www.googleapis.com/calendar/v3/calendars/primary";
export const TZ = "Asia/Karachi";

export type EventInput = {
  janusId: string;
  summary: string;
  description?: string;
  start: number;
  end: number;
  colorId?: string;
  reminders?: number[];
};

function body(e: EventInput) {
  return {
    summary: e.summary,
    description: e.description,
    start: { dateTime: new Date(e.start).toISOString(), timeZone: TZ },
    end: { dateTime: new Date(e.end).toISOString(), timeZone: TZ },
    colorId: e.colorId,
    reminders: {
      useDefault: false,
      overrides: (e.reminders ?? []).map((minutes) => ({ method: "popup", minutes })),
    },
    extendedProperties: { private: { janusId: e.janusId } },
  };
}

/** Creates the event, or updates it in place when it already exists. Returns the event id. */
export async function upsertEvent(email: string, e: EventInput, existingId?: string | null): Promise<string> {
  if (existingId) {
    try {
      const r = await gfetch<{ id: string }>(email, `${BASE}/events/${existingId}`, {
        method: "PATCH",
        body: JSON.stringify(body(e)),
      });
      return r.id;
    } catch (err) {
      if (!(err instanceof GoogleApiError) || (err.status !== 404 && err.status !== 410)) throw err;
    }
  }
  const r = await gfetch<{ id: string }>(email, `${BASE}/events`, { method: "POST", body: JSON.stringify(body(e)) });
  return r.id;
}

export async function deleteEvent(email: string, id: string) {
  try {
    await gfetch(email, `${BASE}/events/${id}`, { method: "DELETE" });
  } catch (err) {
    if (!(err instanceof GoogleApiError) || (err.status !== 404 && err.status !== 410)) throw err;
  }
}

export async function busyIntervals(email: string, from: number, to: number): Promise<[number, number][]> {
  const r = await gfetch<{ items?: { start?: { dateTime?: string }; end?: { dateTime?: string }; transparency?: string }[] }>(
    email,
    `${BASE}/events?singleEvents=true&orderBy=startTime&timeMin=${new Date(from).toISOString()}&timeMax=${new Date(
      to,
    ).toISOString()}&maxResults=250`,
  );
  return (r.items ?? [])
    .filter((i) => i.start?.dateTime && i.end?.dateTime && i.transparency !== "transparent")
    .map((i) => [Date.parse(i.start!.dateTime!), Date.parse(i.end!.dateTime!)]);
}
