// Checks Stay Clock's date rules with no page and no model.
// Run: node --test "site/tests/*.test.mjs"
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { StayIcs } from "../js/stay-ics.js";
import { StayDate, StayRules, StaySources } from "../js/stay-rules.js";

/**
 * A moment given as Thailand time, such as "2026-12-02 14:00".
 *
 * :param text: "YYYY-MM-DD HH:MM" in Asia/Bangkok.
 * :return: The Date.
 */
function bangkok(text) {
  return new Date(`${text.replace(" ", "T")}:00+07:00`);
}

/**
 * Calculate, and fail the test on a refusal.
 *
 * :param input: The visitor's values.
 * :param now: The moment.
 * :return: The result.
 */
function calc(input, now) {
  const result = StayRules.calculate(input, now);
  assert.equal(result.ok, true, result.reason);
  return result;
}

test("dates parse only when real, and print with their weekday", () => {
  assert.equal(StayDate.format(StayDate.parse("2026-12-02")), "2026-12-02");
  assert.equal(StayDate.label(StayDate.parse("2026-12-02")), "Wed 2 Dec 2026");
  assert.equal(StayDate.label(StayDate.parse("2028-02-29")), "Tue 29 Feb 2028");
  for (const bad of ["2026-02-30", "2027-02-29", "2026-13-01", "2026-00-10", "26-12-02", "2026-12-2", "", "tomorrow", "1999-12-31", "2101-01-01"]) {
    assert.equal(StayDate.parse(bad), null, bad);
  }
  assert.equal(StayDate.parseTime("14:00"), 840);
  assert.equal(StayDate.parseTime("00:00"), 0);
  assert.equal(StayDate.parseTime("23:59"), 1439);
  for (const bad of ["24:00", "9:00", "14:60", "2pm", ""]) {
    assert.equal(StayDate.parseTime(bad), null, bad);
  }
});

test("today is the calendar day in Bangkok, whatever the UTC time", () => {
  assert.deepEqual(StayDate.bangkokNow(new Date("2026-12-01T16:59:00Z")), {date: "2026-12-01", time: "23:59"});
  assert.deepEqual(StayDate.bangkokNow(new Date("2026-12-01T17:00:00Z")), {date: "2026-12-02", time: "00:00"});
  assert.deepEqual(StayDate.bangkokNow(new Date("2026-12-31T17:30:00Z")), {date: "2027-01-01", time: "00:30"});
  const late = calc({permittedUntil: "2026-12-10"}, new Date("2026-12-01T17:30:00Z"));
  assert.equal(late.today.date, "2026-12-02");
  assert.equal(late.sections.permission.daysLeft, 8);
});

test("results are the same in every time zone of the machine running them", () => {
  // The calculator never uses the machine's local time zone. Run it in three zones that
  // are on different calendar days at this moment, and compare the whole result.
  const script = fileURLToPath(new URL("../js/stay-rules.js", import.meta.url));
  const code = `import(${JSON.stringify(script)}).then((m) => process.stdout.write(JSON.stringify(m.StayRules.calculate({entryDate: "2026-10-01", permittedUntil: "2026-12-30", addressArrivalDate: "2026-12-02", addressArrivalTime: "23:30", holdsExtension: "yes", travelAbroad: "yes"}, new Date("2026-12-01T18:00:00Z")))))`;
  const outputs = [];
  for (const zone of ["Pacific/Kiritimati", "America/Los_Angeles", "Asia/Bangkok", "UTC"]) {
    outputs.push(execFileSync(process.execPath, ["--input-type=module", "-e", code], {
      env: {...process.env, TZ: zone},
      encoding: "utf8",
    }));
  }
  for (const output of outputs.slice(1)) {
    assert.equal(output, outputs[0]);
  }
  const result = JSON.parse(outputs[0]);
  assert.equal(result.today.date, "2026-12-02");
  assert.equal(result.sections.ninetyDay.dates.due.date, "2026-12-30");
  assert.equal(result.sections.tm30.dates.deadline.date, "2026-12-03");
});

test("90-day report: due 90 days after entry, with both windows", () => {
  const result = calc({entryDate: "2026-10-01", staysOver90Days: "yes"}, bangkok("2026-12-02 09:00"));
  const section = result.sections.ninetyDay;
  assert.equal(section.basis, "entry_plus_90");
  assert.equal(section.dates.due.date, "2026-12-30");
  assert.equal(section.dates.due.label, "Wed 30 Dec 2026");
  assert.equal(section.dates.windowOpens.date, "2026-12-15");
  assert.equal(section.dates.safeOnlineCloses.date, "2026-12-23");
  assert.equal(section.dates.inPersonCloses.date, "2027-01-06");
  assert.equal(section.daysUntilDue, 28);
  assert.equal(section.status, "upcoming");
  assert.ok(section.details.some((line) => line.startsWith("Assumption:")));
  assert.ok(section.onlineNote.includes("Sources disagree"));
  assert.ok(section.rules.some((rule) => rule.id === "ninety_day_online" && rule.sources.some((source) => source.url === "https://tm47.immigration.go.th/")));
});

test("90-day report: each status at the edges of its window", () => {
  const input = {entryDate: "2026-10-01", staysOver90Days: "yes"};
  const cases = [
    ["2026-12-14", "upcoming"],
    ["2026-12-15", "window_open"],
    ["2026-12-23", "window_open"],
    ["2026-12-24", "in_person_now"],
    ["2026-12-30", "in_person_now"],
    ["2027-01-06", "in_person_now"],
    ["2027-01-07", "past_due"],
  ];
  for (const [day, status] of cases) {
    // 23:59 and 00:01 Bangkok time, so a UTC slip would show.
    assert.equal(calc(input, bangkok(`${day} 23:59`)).sections.ninetyDay.status, status, `${day} late`);
    assert.equal(calc(input, bangkok(`${day} 00:01`)).sections.ninetyDay.status, status, `${day} early`);
  }
  assert.match(calc(input, bangkok("2027-01-07 10:00")).sections.ninetyDay.headline, /2,000 THB/);
});

test("90-day report: the receipt's due date wins over entry + 90", () => {
  const result = calc({entryDate: "2026-06-01", receiptNextDue: "2027-01-20", staysOver90Days: "yes"}, bangkok("2026-12-02 09:00"));
  const section = result.sections.ninetyDay;
  assert.equal(section.basis, "receipt");
  assert.equal(section.dates.due.date, "2027-01-20");
  assert.equal(section.dates.windowOpens.date, "2027-01-05");
  assert.equal(section.dates.safeOnlineCloses.date, "2027-01-13");
  assert.equal(section.dates.inPersonCloses.date, "2027-01-27");
  // A receipt alone is enough.
  assert.equal(calc({receiptNextDue: "2027-01-20"}, bangkok("2026-12-02 09:00")).sections.ninetyDay.dates.due.date, "2027-01-20");
});

test("90-day report: leaving Thailand resets the count, so an older receipt gives way", () => {
  // The receipt was issued about 90 days before 2026-12-10, so before this entry.
  const result = calc({entryDate: "2026-11-20", receiptNextDue: "2026-12-10"}, bangkok("2026-12-02 09:00"));
  const section = result.sections.ninetyDay;
  assert.equal(section.basis, "entry_plus_90");
  assert.equal(section.dates.due.date, "2027-02-18");
  assert.ok(section.details.some((line) => line.includes("resets the count")));
  // Entry exactly 90 days before the receipt's date still uses the receipt.
  assert.equal(calc({entryDate: "2026-10-21", receiptNextDue: "2027-01-19"}, bangkok("2026-12-02 09:00")).sections.ninetyDay.basis, "receipt");
});

test("90-day report: not needed for a stay of 90 days or less, and asks for a date", () => {
  const short = calc({entryDate: "2026-10-01", staysOver90Days: "no"}, bangkok("2026-12-02 09:00"));
  assert.equal(short.sections.ninetyDay.status, "not_needed");
  assert.deepEqual(short.events.filter((event) => event.kind === "ninety_day"), []);
  const none = calc({}, bangkok("2026-12-02 09:00"));
  assert.equal(none.sections.ninetyDay.status, "needs_input");
  assert.deepEqual(none.sections.ninetyDay.missing, ["entryDate"]);
  assert.deepEqual(none.missing, ["entryDate", "addressArrivalDate", "permittedUntil", "holdsExtension"]);
  const unsure = calc({entryDate: "2026-10-01", permittedUntil: "2026-12-20"}, bangkok("2026-12-02 09:00"));
  assert.ok(unsure.sections.ninetyDay.details.some((line) => line.includes("only if you stay more than 90 days")));
  assert.ok(unsure.sections.ninetyDay.details.some((line) => line.includes("before this due date")));
});

test("TM30: due 24 hours after arrival, across months, years and leap days", () => {
  const result = calc({addressArrivalDate: "2026-12-02", addressArrivalTime: "14:00"}, bangkok("2026-12-02 14:00"));
  const tm30 = result.sections.tm30;
  assert.equal(tm30.dates.deadline.date, "2026-12-03");
  assert.equal(tm30.dates.deadline.time, "14:00");
  assert.equal(tm30.deadlineText, "Thu 3 Dec 2026 at 14:00 (Thailand time)");
  assert.equal(tm30.hoursLeft, 24);
  assert.equal(tm30.status, "upcoming");
  assert.match(tm30.responsible, /owner, landlord or hotel/);
  assert.ok(tm30.details.some((line) => line.includes("10,000 THB")));
  assert.equal(calc({addressArrivalDate: "2026-12-02", addressArrivalTime: "14:00"}, bangkok("2026-12-03 14:00")).sections.tm30.hoursLeft, 0);
  assert.equal(calc({addressArrivalDate: "2026-12-02", addressArrivalTime: "14:00"}, bangkok("2026-12-03 14:01")).sections.tm30.status, "past_deadline");
  assert.equal(calc({addressArrivalDate: "2026-12-31"}, bangkok("2026-12-31 09:00")).sections.tm30.dates.deadline.date, "2027-01-01");
  assert.equal(calc({addressArrivalDate: "2028-02-28"}, bangkok("2028-02-28 09:00")).sections.tm30.dates.deadline.date, "2028-02-29");
  // With no time, the deadline is the next day, at the same time of day.
  const dateOnly = calc({addressArrivalDate: "2026-12-02"}, bangkok("2026-12-03 23:00")).sections.tm30;
  assert.equal(dateOnly.status, "upcoming");
  assert.match(dateOnly.deadlineText, /same time of day/);
  assert.equal(calc({addressArrivalDate: "2026-12-02"}, bangkok("2026-12-04 00:00")).sections.tm30.status, "past_deadline");
});

test("permission to stay: days left, and the overstay fine with its 20,000 THB cap", () => {
  const now = bangkok("2026-12-02 09:00");
  const ok = calc({permittedUntil: "2027-03-01"}, now).sections.permission;
  assert.equal(ok.status, "ok");
  assert.equal(ok.daysLeft, 89);
  assert.equal(ok.dates.extensionApplicationsFrom.date, "2027-01-30");
  assert.equal(calc({permittedUntil: "2027-01-01"}, now).sections.permission.status, "act_soon");
  assert.equal(calc({permittedUntil: "2027-01-02"}, now).sections.permission.status, "ok");
  assert.match(calc({permittedUntil: "2026-12-02"}, now).sections.permission.headline, /^Today is the last day/);
  const fines = [
    ["2026-12-01", 1, 500],
    ["2026-11-30", 2, 1000],
    ["2026-10-24", 39, 19500],
    ["2026-10-23", 40, 20000],
    ["2026-10-22", 41, 20000],
    ["2025-12-02", 365, 20000],
  ];
  for (const [until, days, fine] of fines) {
    const section = calc({permittedUntil: until}, now).sections.permission;
    assert.equal(section.status, "overstay", until);
    assert.equal(section.overstayDays, days, until);
    assert.equal(section.overstayFineTHB, fine, until);
  }
  assert.match(calc({permittedUntil: "2026-10-22"}, now).sections.permission.headline, /20,000 THB/);
});

test("re-entry permit: warns only an extension holder who plans to travel", () => {
  const now = bangkok("2026-12-02 09:00");
  assert.equal(calc({holdsExtension: "yes", travelAbroad: "yes"}, now).sections.reEntry.status, "warning");
  assert.match(calc({holdsExtension: "yes", travelAbroad: "yes"}, now).sections.reEntry.headline, /cancelled/);
  assert.equal(calc({holdsExtension: "yes", travelAbroad: "no"}, now).sections.reEntry.status, "info");
  assert.deepEqual(calc({holdsExtension: "yes"}, now).sections.reEntry.missing, ["travelAbroad"]);
  assert.equal(calc({holdsExtension: "no", travelAbroad: "yes"}, now).sections.reEntry.status, "not_needed");
  assert.equal(calc({travelAbroad: "yes"}, now).sections.reEntry.status, "needs_input");
  assert.equal(calc({holdsExtension: "unsure", travelAbroad: "yes"}, now).sections.reEntry.status, "needs_input");
});

test("the calculator refuses values that make no sense, one reason each", () => {
  const cases = [
    [{entryDate: "2026-02-30"}, "entryDate"],
    [{permittedUntil: "12/30/2026"}, "permittedUntil"],
    [{receiptNextDue: "soon"}, "receiptNextDue"],
    [{addressArrivalDate: "2026-12-32"}, "addressArrivalDate"],
    [{addressArrivalDate: "2026-12-02", addressArrivalTime: "2pm"}, "addressArrivalTime"],
    [{addressArrivalTime: "14:00"}, "addressArrivalDate"],
    [{entryDate: "2026-12-10", permittedUntil: "2026-12-01"}, "permittedUntil"],
    [{staysOver90Days: "maybe"}, "staysOver90Days"],
    [{holdsExtension: "true"}, "holdsExtension"],
    [{travelAbroad: "Y"}, "travelAbroad"],
  ];
  for (const [input, field] of cases) {
    const result = StayRules.calculate(input, bangkok("2026-12-02 09:00"));
    assert.equal(result.ok, false, JSON.stringify(input));
    assert.equal(result.field, field, JSON.stringify(input));
    assert.ok(result.reason.length > 10);
  }
  // Spaces around values are fine.
  assert.equal(calc({entryDate: " 2026-10-01 ", holdsExtension: " yes "}, bangkok("2026-12-02 09:00")).values.entryDate, "2026-10-01");
});

test("the timeline holds the next 120 days in date order; the calendar file holds every future date", () => {
  const result = calc({
    entryDate: "2026-10-01",
    permittedUntil: "2027-06-30",
    staysOver90Days: "yes",
    addressArrivalDate: "2026-12-02",
    addressArrivalTime: "14:00",
  }, bangkok("2026-12-16 09:00"));
  // 15 Dec (window opens) is past; 30 Jun 2027 is more than 120 days away.
  const dates = result.timeline.map((event) => event.date);
  assert.deepEqual(dates, ["2026-12-23", "2026-12-30", "2027-01-06"]);
  assert.deepEqual([...dates].sort(), dates);
  assert.deepEqual(result.events.map((event) => event.date), ["2026-12-23", "2026-12-30", "2027-01-06", "2027-05-31", "2027-06-30"]);
  const soon = calc({addressArrivalDate: "2026-12-02", addressArrivalTime: "14:00", permittedUntil: "2027-04-01"}, bangkok("2026-12-02 15:00"));
  assert.deepEqual(soon.timeline.map((event) => `${event.date} ${event.time}`), ["2026-12-03 14:00", "2027-03-02 ", "2027-04-01 "]);
});

test("the .ics file has one reminder per event, in UTC for the TM30 time and as plain dates otherwise", () => {
  const result = calc({entryDate: "2026-10-01", addressArrivalDate: "2026-12-02", addressArrivalTime: "14:00"}, bangkok("2026-12-02 15:00"));
  const text = StayIcs.build(result.events, new Date("2026-12-02T08:00:00Z"), StayRules.DISCLAIMER);
  assert.ok(text.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(text.endsWith("END:VCALENDAR\r\n"));
  assert.equal(text.split("BEGIN:VEVENT").length - 1, result.events.length);
  assert.equal(text.split("BEGIN:VALARM").length - 1, result.events.length);
  // 14:00 in Bangkok is 07:00 UTC.
  assert.ok(text.includes("DTSTART:20261203T070000Z\r\n"));
  assert.ok(text.includes("DTSTART;VALUE=DATE:20261230\r\nDTEND;VALUE=DATE:20261231\r\n"));
  assert.ok(text.includes("DTSTAMP:20261202T080000Z"));
  for (const line of text.split("\r\n")) {
    assert.ok(line.length <= 75, line);
    assert.ok(!line.includes("\n"));
  }
  // Commas in titles and the disclaimer are escaped.
  assert.ok(!/SUMMARY:[^\r]*[^\\],/.test(text));
  assert.ok(/^[\x00-\x7f]*$/.test(text), "The file should be ASCII.");
});

test("every rule cites sources that exist, and every source is used", () => {
  const all = StayRules.rulesAndSources();
  assert.equal(all.sources.length, 10);
  assert.equal(all.rulesChecked, "2 Dec 2026");
  const used = new Set();
  for (const rule of all.rules) {
    assert.ok(rule.sources.length > 0, rule.id);
    for (const source of rule.sources) {
      assert.match(source.url, /^https:\/\//);
      used.add(source.id);
    }
  }
  for (const source of StaySources.LIST) {
    assert.ok(used.has(source.id), source.id);
  }
  assert.match(all.disclaimer, /not legal advice/);
});

test("official and legal sources come first in every list, and the law backs the TM30 and fine rules", () => {
  const rank = {official: 0, law: 0, guide: 1};
  const all = StayRules.rulesAndSources();
  for (const list of [all.sources, ...all.rules.map((rule) => rule.sources)]) {
    const ranks = list.map((source) => rank[source.kind]);
    assert.deepEqual(ranks, [...ranks].sort(), JSON.stringify(list.map((source) => source.id)));
  }
  assert.equal(all.sources[0].id, "immigration");
  const byId = Object.fromEntries(all.rules.map((rule) => [rule.id, rule]));
  const ids = (rule) => rule.sources.map((source) => source.id);
  // TM30: the duty is section 38, filed on the official TM30 system; the fines are section 77.
  assert.ok(ids(byId.tm30_deadline).includes("immigration_act"));
  assert.ok(ids(byId.tm30_deadline).includes("tm30_portal"));
  assert.match(byId.tm30_deadline.rule, /section 38/);
  assert.match(byId.tm30_fines.rule, /up to 2,000 THB, or 2,000 to 10,000 THB for a hotel manager \(Immigration Act section 77\)/);
  assert.deepEqual(ids(byId.tm30_fines), ["immigration_act", "duolexx"]);
  // The 90-day fines: what the law allows, and what guides report in practice.
  assert.match(byId.ninety_day_fines.rule, /\(per guides\)/);
  assert.match(byId.ninety_day_fines.rule, /up to 5,000 THB plus up to 200 THB a day until you report \(section 76\)/);
  assert.match(byId.overstay_fine.rule, /section 81/);
  assert.ok(ids(byId.overstay_fine).includes("thai_embassy_dc"));
  assert.match(byId.re_entry_permit.rule, /section 39/);
  const tm30 = calc({addressArrivalDate: "2026-12-02"}, bangkok("2026-12-02 09:00")).sections.tm30;
  assert.equal(tm30.rules[0].sources[0].id, "immigration");
  assert.ok(tm30.details.some((line) => line.includes("section 77")));
});

test("the example stay fills every section and the timeline, counted from today", () => {
  for (const day of ["2026-12-02", "2027-02-28", "2027-12-31", "2028-03-01"]) {
    const now = bangkok(`${day} 23:30`);
    const values = StayRules.exampleValues(now);
    const today = StayDate.parse(day);
    assert.equal(StayDate.parse(values.entryDate), today - 30, day);
    assert.equal(StayDate.parse(values.permittedUntil), today + 60, day);
    assert.equal(StayDate.parse(values.addressArrivalDate), today - 1, day);
    assert.equal(values.addressArrivalTime, "15:00");
    assert.deepEqual([values.staysOver90Days, values.holdsExtension, values.travelAbroad], ["yes", "yes", "yes"]);
    const result = calc(values, now);
    for (const [key, section] of Object.entries(result.sections)) {
      assert.notEqual(section.status, "needs_input", `${day} ${key}`);
    }
    assert.deepEqual(result.missing, []);
    assert.ok(result.timeline.length >= 4, day);
    assert.equal(result.sections.ninetyDay.dates.due.date, values.permittedUntil);
    assert.equal(result.sections.reEntry.status, "warning");
  }
});

test("the overstay fine table gives ready-made totals for the assistant to quote", () => {
  const ok = calc({permittedUntil: "2027-03-01"}, bangkok("2026-12-02 09:00")).sections.permission;
  const over = calc({permittedUntil: "2026-11-25"}, bangkok("2026-12-02 09:00")).sections.permission;
  for (const section of [ok, over]) {
    const table = Object.fromEntries(section.overstayFineTable.map((row) => [row.days, row.fineTHB]));
    assert.deepEqual(table, {1: 500, 2: 1000, 3: 1500, 5: 2500, 7: 3500, 10: 5000, 14: 7000, 30: 15000, 40: 20000, 60: 20000});
  }
  assert.equal(over.overstayFineTHB, 3500);
});
