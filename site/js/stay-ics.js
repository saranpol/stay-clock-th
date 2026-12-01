// Builds an iCalendar (.ics) file of reminders from Stay Clock's events. Pure text, no page.
import { StayDate } from "./stay-rules.js";

/**
 * Turns calculated events into an .ics file that calendar apps can import.
 *
 * All-day events use plain dates, so no time zone can move them. An event with a time
 * (the TM30 deadline) is written in UTC, worked out from Thailand time (UTC+7).
 */
export class StayIcs {
  /**
   * The name of the downloaded file.
   */
  static FILE_NAME = "stay-clock-reminders.ics";

  /**
   * Who made the file, as calendar apps show it.
   */
  static PRODUCT = "-//Stay Clock//Thailand immigration dates//EN";

  /**
   * Build the file.
   *
   * :param events: Events from StayRules.calculate(): date, time, kind and title.
   * :param now: The moment the file is made, as a Date (its DTSTAMP).
   * :param disclaimer: A line added to each event's description.
   * :return: The file's text, with CRLF line ends.
   */
  static build(events, now, disclaimer) {
    const stamp = StayIcs.utcStamp(now);
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      `PRODID:${StayIcs.PRODUCT}`,
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:Stay Clock reminders",
    ];
    for (const event of events) {
      lines.push(...StayIcs.eventLines(event, stamp, disclaimer));
    }
    lines.push("END:VCALENDAR");
    const folded = [];
    for (const line of lines) {
      folded.push(StayIcs.fold(line));
    }
    return `${folded.join("\r\n")}\r\n`;
  }

  /**
   * Write one event, with a reminder before it.
   *
   * :param event: The event.
   * :param stamp: The DTSTAMP value.
   * :param disclaimer: A line added to the description.
   * :return: The event's lines.
   */
  static eventLines(event, stamp, disclaimer) {
    const day = StayDate.parse(event.date);
    const lines = [
      "BEGIN:VEVENT",
      `UID:stay-clock-${event.kind}-${event.date.replaceAll("-", "")}-${StayIcs.slug(event.title)}@stay-clock-th`,
      `DTSTAMP:${stamp}`,
    ];
    if (event.time) {
      // Thailand is UTC+7 all year, so the UTC time is 7 hours earlier.
      const minutes = day * 1440 + StayIcs.minutes(event.time) - 7 * 60;
      lines.push(`DTSTART:${StayIcs.utcFromMinutes(minutes)}`);
      lines.push(`DTEND:${StayIcs.utcFromMinutes(minutes + 30)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${StayIcs.compactDate(day)}`);
      lines.push(`DTEND;VALUE=DATE:${StayIcs.compactDate(day + 1)}`);
    }
    lines.push(`SUMMARY:${StayIcs.escape(event.title)}`);
    lines.push(`DESCRIPTION:${StayIcs.escape(`${event.title}. ${disclaimer}`)}`);
    lines.push("BEGIN:VALARM");
    lines.push("ACTION:DISPLAY");
    lines.push(`DESCRIPTION:${StayIcs.escape(event.title)}`);
    // An all-day event starts at midnight, so 12 hours before is noon the day before.
    lines.push(event.time ? "TRIGGER:-PT2H" : "TRIGGER:-PT12H");
    lines.push("END:VALARM");
    lines.push("END:VEVENT");
    return lines;
  }

  /**
   * Read "HH:MM" as minutes after midnight.
   *
   * :param time: The time.
   * :return: The minutes.
   */
  static minutes(time) {
    return StayDate.parseTime(time);
  }

  /**
   * Write a day as YYYYMMDD.
   *
   * :param day: The day number.
   * :return: The compact date.
   */
  static compactDate(day) {
    return StayDate.format(day).replaceAll("-", "");
  }

  /**
   * Write minutes since 1970 as a UTC date-time, such as 20261203T070000Z.
   *
   * :param minutes: Minutes since 1970-01-01 00:00 UTC.
   * :return: The date-time.
   */
  static utcFromMinutes(minutes) {
    return StayIcs.utcStamp(new Date(minutes * 60000));
  }

  /**
   * Write a moment as a UTC date-time, such as 20261203T070000Z.
   *
   * :param date: The moment.
   * :return: The date-time.
   */
  static utcStamp(date) {
    return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  }

  /**
   * Make a short id part from a title.
   *
   * :param title: The event's title.
   * :return: Lower-case letters and digits joined by "-".
   */
  static slug(title) {
    return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  }

  /**
   * Escape text for an iCalendar value.
   *
   * :param text: The text.
   * :return: The escaped text.
   */
  static escape(text) {
    return String(text).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }

  /**
   * Fold a long line at 74 characters, as RFC 5545 asks. The text is ASCII, so characters
   * and octets are the same.
   *
   * :param line: The line.
   * :return: The folded line.
   */
  static fold(line) {
    const parts = [];
    let rest = line;
    while (rest.length > 74) {
      parts.push(rest.slice(0, 74));
      rest = ` ${rest.slice(74)}`;
    }
    parts.push(rest);
    return parts.join("\r\n");
  }
}
