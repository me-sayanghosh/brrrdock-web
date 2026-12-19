// Banners, the advent calendar and meeting reminders. A port of parts of SnowCore/Extras.swift.

export const MESSAGE_LIMIT = 40;

export function countdownMessage(days) {
  if (days === 0) return 'Merry Christmas!';
  if (days === 1) return 'Just 1 sleep until Christmas!';
  return `${days} sleeps until Christmas!`;
}

/** The next time the clock reads `time` ("HH:MM"): later today, or else tomorrow. */
export function nextOccurrence(time, now = new Date()) {
  const [hours, minutes] = time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  const at = new Date(now);
  at.setHours(hours, minutes, 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return at.getTime();
}

/**
 * Takes the banner that is due, if one is. A daily one moves on to tomorrow. One that is more than
 * an hour late, because the computer slept through it, is passed over.
 */
export function takeDue(list, now = Date.now()) {
  for (;;) {
    const due = list.filter((m) => m.at <= now).sort((a, b) => a.at - b.at)[0];
    if (!due) return null;
    const at = due.at;
    if (due.daily) {
      const next = new Date(due.at);
      while (next.getTime() <= now) next.setDate(next.getDate() + 1);
      due.at = next.getTime();
    } else {
      list.splice(list.indexOf(due), 1);
    }
    if (now - at < 3_600_000) return due;
  }
}

/** What Santa should say about the meetings now: one line before each, and one as it starts. */
export function meetingBanner(events, now, leadMinutes, showTitles) {
  for (const event of events) {
    const name = showTitles ? event.title : 'Your meeting';
    if (!event.started && now >= event.at) {
      event.started = event.warned = true;
      if (now - event.at < 180_000) return `${name} is starting`;
    } else if (!event.warned && now >= event.at - leadMinutes * 60_000) {
      event.warned = true;
      return `${name} in ${Math.max(1, Math.ceil((event.at - now) / 60_000))} min`;
    }
  }
  return null;
}

export const clockText = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export const TREATS = {
  flight: { title: 'A note from Santa', icon: 'plane' },
  presents: { title: 'Presents from the sky', icon: 'gift' },
  penguinParade: { title: 'Penguin parade', icon: 'penguin' },
  blizzard: { title: 'Snow day', icon: 'wind' },
  fireworks: { title: 'Fireworks', icon: 'sparkles' },
  goldenLights: { title: 'Golden lights', icon: 'star' },
};

/** What is behind a door. */
export function treat(day) {
  const notes = { 1: 'Advent begins. Be of good cheer!', 6: 'Saint Nicholas says hello!', 13: 'Halfway there. Cocoa time?', 21: 'Longest night. Light a candle.' };
  if (notes[day]) return { kind: 'flight', message: notes[day] };
  if (day === 24) return { kind: 'fireworks' };
  const usual = [{ kind: 'presents' }, { kind: 'penguinParade' }, { kind: 'goldenLights' }, { kind: 'blizzard' },
    { kind: 'flight', message: "Santa checked. You're on the nice list." }, { kind: 'fireworks' }];
  return usual[(day * 5 + 1) % usual.length];
}

/** In December a door opens on its day. The rest of the year the demo lets visitors try them all. */
export function canOpenDoor(day, now = new Date()) {
  if (day < 1 || day > 24) return false;
  return now.getMonth() !== 11 || day <= now.getDate();
}
