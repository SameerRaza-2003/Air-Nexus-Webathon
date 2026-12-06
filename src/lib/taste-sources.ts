/** Options shared by the Hamkhayal source cards (client) and their server actions. */

export const ACTIVITIES = [
  "Running",
  "Walking",
  "Cycling",
  "Swimming",
  "Gym",
  "Powerlifting",
  "Calisthenics",
  "CrossFit",
  "Yoga",
  "Hiking",
  "Football",
  "Cricket",
  "Basketball",
  "Badminton",
  "Tennis",
  "Table tennis",
  "Squash",
  "Boxing",
  "Martial arts",
] as const;

export const FREQUENCIES = [
  "every day",
  "5 times a week",
  "3 times a week",
  "twice a week",
  "once a week",
  "on weekends",
  "now and then",
] as const;

export const MAX_ACTIVITIES = 4;
export const TOP_N = 5;

/** "Running (3 times a week)" -> { activity: "Running", frequency: "3 times a week" } */
export function parseActivity(entry: string) {
  const m = entry.match(/^\s*(.+?)\s*(?:\(([^)]*)\))?\s*$/);
  const name = (m?.[1] ?? entry).toLowerCase();
  const activity = ACTIVITIES.find((a) => a.toLowerCase() === name);
  return activity ? { activity, frequency: m?.[2]?.trim() ?? "" } : null;
}

export const formatActivity = (activity: string, frequency: string) => (frequency ? `${activity} (${frequency})` : activity);
