// Stay Clock's rules and date calculator. Plain data and pure functions, with no page:
// the page (stay-page.js), the assistant's actions (site-actions.js), the bridge that other
// agent sites call (bridge/bridge-actions.js) and the Node tests all use this one module,
// so every date comes from the same code.
//
// Dates are calendar days in Thailand (Asia/Bangkok, UTC+7, no daylight saving time).
// They are handled as "YYYY-MM-DD" strings and whole day numbers, never as local Date
// objects, so the visitor's own time zone can never shift a date by one.

/**
 * Calendar-day arithmetic on "YYYY-MM-DD" strings.
 */
export class StayDate {
  /**
   * Milliseconds in one day.
   */
  static DAY_MS = 86400000;

  /**
   * Thailand's offset from UTC, in milliseconds. Thailand has no daylight saving time.
   */
  static BANGKOK_OFFSET_MS = 7 * 3600000;

  /**
   * Short weekday names, Sunday first, as Date.getUTCDay() counts them.
   */
  static WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  /**
   * Short month names, January first.
   */
  static MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /**
   * Turn "YYYY-MM-DD" into a day number (days since 1970-01-01).
   *
   * :param text: The date text.
   * :return: The day number, or null when the text is not a real date from 2000 to 2100.
   */
  static parse(text) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || "").trim());
    if (!match) {
      return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
      return null;
    }
    const ms = Date.UTC(year, month - 1, day);
    const back = new Date(ms);
    // Date.UTC rolls 30 February over into March, so a round trip finds made-up days.
    if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day) {
      return null;
    }
    return Math.round(ms / StayDate.DAY_MS);
  }

  /**
   * Turn a day number back into "YYYY-MM-DD".
   *
   * :param day: The day number.
   * :return: The date text.
   */
  static format(day) {
    return new Date(day * StayDate.DAY_MS).toISOString().slice(0, 10);
  }

  /**
   * Give a day as people read it, such as "Wed 2 Dec 2026".
   *
   * :param day: The day number.
   * :return: The label.
   */
  static label(day) {
    const date = new Date(day * StayDate.DAY_MS);
    return `${StayDate.WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${StayDate.MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  }

  /**
   * Give a day in both forms: the one the actions take, and the one people read.
   *
   * :param day: The day number.
   * :return: {date, label}.
   */
  static both(day) {
    return {
      date: StayDate.format(day),
      label: StayDate.label(day),
    };
  }

  /**
   * Read the date and time in Thailand at a moment.
   *
   * :param now: The moment, as a Date.
   * :return: {date: "YYYY-MM-DD", time: "HH:MM"} in Asia/Bangkok.
   */
  static bangkokNow(now) {
    const shifted = new Date(now.getTime() + StayDate.BANGKOK_OFFSET_MS).toISOString();
    return {
      date: shifted.slice(0, 10),
      time: shifted.slice(11, 16),
    };
  }

  /**
   * Read "HH:MM" as minutes after midnight.
   *
   * :param text: The time text.
   * :return: The minutes, or null when the text is not a 24-hour time.
   */
  static parseTime(text) {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(text || "").trim());
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  }
}

/**
 * The sources Stay Clock cites. Each rule names the ones it comes from.
 */
export class StaySources {
  /**
   * Every source, official ones first.
   */
  static LIST = [
    {
      id: "immigration",
      short: "Immigration Bureau",
      title: "Immigration Bureau of Thailand (official)",
      url: "https://www.immigration.go.th/",
      kind: "official",
    },
    {
      id: "immigration_act",
      short: "Immigration Act",
      title: "Immigration Act B.E. 2522 (1979), sections 37, 38, 39, 76, 77 and 81 (law text: unofficial English translation hosted by the Royal Thai Police; the Thai text is binding)",
      url: "https://royalthaipolice.go.th/downloads/laws/laws_03_03-03.pdf",
      kind: "law",
    },
    {
      id: "tm47_portal",
      short: "TM.47 portal",
      title: "Online 90-day report portal, TM.47 (official)",
      url: "https://tm47.immigration.go.th/",
      kind: "official",
    },
    {
      id: "tm30_portal",
      short: "TM30 portal",
      title: "Online TM30 notification of residence for foreigners (official)",
      url: "https://tm30.immigration.go.th/",
      kind: "official",
    },
    {
      id: "thai_embassy_dc",
      short: "Royal Thai Embassy",
      title: "Royal Thai Embassy, Washington DC: Thailand visa overstay regulations (official)",
      url: "https://washingtondc.thaiembassy.org/en/page/advice-on-thailand-visa-overstay-regulations",
      kind: "official",
    },
    {
      id: "acclime",
      short: "Acclime",
      title: "Acclime: 90-day reporting online",
      url: "https://thailand.acclime.com/guides/90-day-reporting-online/",
      kind: "guide",
    },
    {
      id: "thaiger",
      short: "The Thaiger",
      title: "The Thaiger: how to complete your 90-day residency report",
      url: "https://thethaiger.com/guides/visa-information/how-to-complete-your-90-day-residency-report-for-long-term-visa-holders-in-thailand",
      kind: "guide",
    },
    {
      id: "cm_property",
      short: "Chiang Mai Property",
      title: "Chiang Mai Property: 90-day report in Thailand",
      url: "https://chiangmai-property.com/chiang-mai/blog/90-day-report-thailand",
      kind: "guide",
    },
    {
      id: "thailandknowhow",
      short: "Thailand Know How",
      title: "Thailand Know How: 90-day reporting online",
      url: "https://thailandknowhow.com/90-day-reporting-in-thailand-how-to-do-it-online/",
      kind: "guide",
    },
    {
      id: "duolexx",
      short: "Duolexx",
      title: "Duolexx: TM30 vs the 90-day report",
      url: "https://duolexx.com/en/blog/tm30-vs-90-day-report-in-thailand-the-two-rules-explained",
      kind: "guide",
    },
  ];

  /**
   * Look up sources by id.
   *
   * :param ids: The source ids.
   * :return: Copies of the sources, in LIST order, so official and legal sources always
   *   come before guides.
   */
  static pick(ids) {
    const picked = [];
    for (const source of StaySources.LIST) {
      if (ids.includes(source.id)) {
        picked.push({...source});
      }
    }
    return picked;
  }
}

/**
 * The rules Stay Clock applies, and the calculator that applies them to one visitor's dates.
 */
export class StayRules {
  /**
   * Shown with every result.
   */
  static DISCLAIMER = "Stay Clock is not legal advice. Rules and office practice change and differ between immigration offices. Confirm your dates with your local immigration office.";

  /**
   * Days ahead that the timeline shows.
   */
  static TIMELINE_DAYS = 120;

  /**
   * When the rules and sources were last checked against the sources.
   */
  static RULES_CHECKED = "2 Dec 2026";

  /**
   * The rules, each with the sources it comes from. Nothing here goes beyond the sources.
   */
  static RULES = [
    {
      id: "ninety_day_applies",
      topic: "90-day report (TM.47)",
      rule: "The 90-day report applies only when you stay in Thailand for more than 90 days in a row, and repeats every 90 days (Immigration Act section 37(5)).",
      sources: ["immigration", "immigration_act", "thaiger", "duolexx"],
    },
    {
      id: "ninety_day_due",
      topic: "90-day report (TM.47)",
      rule: "Your due date is the next due date printed on your last TM.47 receipt. With no receipt, Stay Clock counts 90 days from your last entry date. That is an assumption: check it with your office.",
      sources: ["immigration", "thaiger", "cm_property"],
    },
    {
      id: "ninety_day_in_person",
      topic: "90-day report (TM.47)",
      rule: "In person, you can report from 15 days before to 7 days after the due date.",
      sources: ["thaiger", "cm_property", "thailandknowhow", "duolexx"],
    },
    {
      id: "ninety_day_online",
      topic: "90-day report (TM.47)",
      rule: "Online reporting opens 15 days before the due date. Sources disagree on when it closes: some say 7 days after the due date, newer guides say the portal closes 7 days before it. Stay Clock shows the safe online window, from 15 to 7 days before the due date.",
      sources: ["tm47_portal", "acclime", "thaiger", "cm_property", "thailandknowhow"],
    },
    {
      id: "ninety_day_first_report",
      topic: "90-day report (TM.47)",
      rule: "Your first 90-day report is usually made in person. Online reporting usually works from the second report.",
      sources: ["thaiger", "thailandknowhow", "acclime", "duolexx"],
    },
    {
      id: "ninety_day_reset",
      topic: "90-day report (TM.47)",
      rule: "Leaving Thailand resets the count: after you re-enter, the next report is due 90 days after the new entry date.",
      sources: ["thaiger", "cm_property", "duolexx"],
    },
    {
      id: "ninety_day_fines",
      topic: "90-day report (TM.47)",
      rule: "A late report costs a 2,000 THB fine, paid in person only (per guides). If you are caught not reporting, the fine can be higher: the Act allows up to 5,000 THB plus up to 200 THB a day until you report (section 76), and guides quote 4,000 to 5,000 THB in practice.",
      sources: ["immigration_act", "acclime", "thaiger", "cm_property", "duolexx"],
    },
    {
      id: "tm30_deadline",
      topic: "TM30 (notice of residence)",
      rule: "The house owner, landlord or hotel manager must notify immigration (form TM30) within 24 hours of the foreigner's arrival at the address (Immigration Act section 38). It can be filed online on the official TM30 system.",
      sources: ["immigration", "immigration_act", "tm30_portal", "duolexx"],
    },
    {
      id: "tm30_fines",
      topic: "TM30 (notice of residence)",
      rule: "A missed TM30 is the owner's offence: a fine of up to 2,000 THB, or 2,000 to 10,000 THB for a hotel manager (Immigration Act section 77).",
      sources: ["immigration_act", "duolexx"],
    },
    {
      id: "tm30_practice",
      topic: "TM30 (notice of residence)",
      rule: "Practice varies by office (per guides). Many expect a new TM30 after you return from abroad or from another province.",
      sources: ["duolexx"],
    },
    {
      id: "permission_end",
      topic: "Permission to stay",
      rule: "Leave Thailand, or get an extension, by your \"permitted to stay until\" date. Extensions must be applied for before that date. Many offices accept applications from about 30 days before it: check your office.",
      sources: ["immigration"],
    },
    {
      id: "overstay_fine",
      topic: "Permission to stay",
      rule: "Overstaying costs 500 THB per day, capped at 20,000 THB (Royal Thai Embassy). The Act allows a fine of up to 20,000 THB, up to 2 years in prison, or both (section 81). Longer overstays can lead to a ban on entering Thailand.",
      sources: ["immigration", "immigration_act", "thai_embassy_dc"],
    },
    {
      id: "re_entry_permit",
      topic: "Re-entry permit",
      rule: "If you hold an extension of stay or a non-immigrant permission and leave Thailand without a re-entry permit, the permission is cancelled (Immigration Act section 39).",
      sources: ["immigration", "immigration_act"],
    },
  ];

  /**
   * The calculator's fields, with what each one is.
   */
  static FIELDS = {
    entryDate: "Date of your last entry into Thailand (the arrival stamp)",
    permittedUntil: "\"Permitted to stay until\" date (from the stamp or your extension)",
    receiptNextDue: "Next 90-day due date printed on your last TM.47 receipt",
    staysOver90Days: "Do you plan to stay in Thailand for more than 90 days in a row?",
    addressArrivalDate: "Date you arrived at your current address (for TM30)",
    addressArrivalTime: "Time you arrived at that address (for TM30)",
    holdsExtension: "Do you hold an extension of stay or a non-immigrant permission?",
    travelAbroad: "Do you plan to travel abroad before your permission ends?",
  };

  /**
   * The date fields.
   */
  static DATE_FIELDS = ["entryDate", "permittedUntil", "receiptNextDue", "addressArrivalDate"];

  /**
   * The yes/no fields, and the answers they take. "" means not answered.
   */
  static CHOICE_FIELDS = ["staysOver90Days", "holdsExtension", "travelAbroad"];

  /**
   * The answers a yes/no field takes.
   */
  static CHOICES = ["yes", "no", "unsure"];

  /**
   * Overstay fine per day, in THB.
   */
  static OVERSTAY_THB_PER_DAY = 500;

  /**
   * Most an overstay fine can be, in THB.
   */
  static OVERSTAY_CAP_THB = 20000;

  /**
   * The clock the page and the actions count from. Tests replace it to pin today's date.
   *
   * :return: The current moment.
   */
  static clock() {
    return new Date();
  }

  /**
   * Give an empty set of calculator values.
   *
   * :return: Every field, empty.
   */
  static emptyValues() {
    const values = {};
    for (const name of Object.keys(StayRules.FIELDS)) {
      values[name] = "";
    }
    return values;
  }

  /**
   * Give a realistic example stay, counted from today in Thailand: entry 30 days ago,
   * permitted to stay until 60 days ahead, staying more than 90 days, arrived at the
   * address yesterday at 15:00, an extension holder who plans to travel. Every section
   * of the result then has something to show.
   *
   * :param now: The moment to count from, as a Date.
   * :return: The example's values, by field name.
   */
  static exampleValues(now) {
    const today = StayDate.parse(StayDate.bangkokNow(now).date);
    return {
      ...StayRules.emptyValues(),
      entryDate: StayDate.format(today - 30),
      permittedUntil: StayDate.format(today + 60),
      staysOver90Days: "yes",
      addressArrivalDate: StayDate.format(today - 1),
      addressArrivalTime: "15:00",
      holdsExtension: "yes",
      travelAbroad: "yes",
    };
  }

  /**
   * Check the visitor's values. Every field may be empty; what is given must make sense.
   *
   * :param input: The values by field name. Unknown names are ignored.
   * :return: {ok: true, values} with trimmed text, or {ok: false, reason, field}.
   */
  static check(input) {
    const values = StayRules.emptyValues();
    for (const name of Object.keys(values)) {
      if (input && input[name] !== undefined && input[name] !== null) {
        values[name] = String(input[name]).trim();
      }
    }
    for (const name of StayRules.DATE_FIELDS) {
      if (values[name] && StayDate.parse(values[name]) === null) {
        return StayRules.refuse(name, `${StayRules.FIELDS[name]}: give a real date from 2000 to 2100 as YYYY-MM-DD.`);
      }
    }
    for (const name of StayRules.CHOICE_FIELDS) {
      if (values[name] && !StayRules.CHOICES.includes(values[name])) {
        return StayRules.refuse(name, `${StayRules.FIELDS[name]}: answer yes, no or unsure.`);
      }
    }
    if (values.addressArrivalTime && StayDate.parseTime(values.addressArrivalTime) === null) {
      return StayRules.refuse("addressArrivalTime", "Arrival time at the address: give a 24-hour time as HH:MM, such as 14:00.");
    }
    if (values.addressArrivalTime && !values.addressArrivalDate) {
      return StayRules.refuse("addressArrivalDate", "Give the date you arrived at the address too, not only the time.");
    }
    const entry = StayDate.parse(values.entryDate);
    const until = StayDate.parse(values.permittedUntil);
    if (entry !== null && until !== null && until < entry) {
      return StayRules.refuse("permittedUntil", "The \"permitted to stay until\" date is before your entry date. Check both stamps.");
    }
    return {
      ok: true,
      values: values,
    };
  }

  /**
   * Build a refusal.
   *
   * :param field: The field at fault.
   * :param reason: What is wrong, in plain words.
   * :return: {ok: false, reason, field}.
   */
  static refuse(field, reason) {
    return {
      ok: false,
      reason: reason,
      field: field,
    };
  }

  /**
   * Give the rules with their sources, as the assistant and other sites read them.
   *
   * :return: The rules, the sources and the disclaimer.
   */
  static rulesAndSources() {
    const rules = [];
    for (const rule of StayRules.RULES) {
      rules.push({
        id: rule.id,
        topic: rule.topic,
        rule: rule.rule,
        sources: StaySources.pick(rule.sources),
      });
    }
    return {
      rules: rules,
      sources: StaySources.pick(StaySources.LIST.map(StayRules.sourceId)),
      disclaimer: StayRules.DISCLAIMER,
      rulesChecked: StayRules.RULES_CHECKED,
    };
  }

  /**
   * Read a source's id.
   *
   * :param source: A source.
   * :return: Its id.
   */
  static sourceId(source) {
    return source.id;
  }

  /**
   * Give the rules with the given ids, for one result section.
   *
   * :param ids: The rule ids.
   * :return: Each rule's id, text and sources.
   */
  static rulesFor(ids) {
    const found = [];
    for (const rule of StayRules.RULES) {
      if (ids.includes(rule.id)) {
        found.push({
          id: rule.id,
          rule: rule.rule,
          sources: StaySources.pick(rule.sources),
        });
      }
    }
    return found;
  }

  /**
   * Work out every date for one visitor.
   *
   * :param input: The visitor's values (see FIELDS). Every field may be empty.
   * :param now: The moment to count from, as a Date. Today is its date in Thailand.
   * :return: {ok: false, reason, field} for values that make no sense, or {ok: true,
   *   today, values, sections, events, timeline, missing, disclaimer}.
   */
  static calculate(input, now) {
    const checked = StayRules.check(input);
    if (!checked.ok) {
      return checked;
    }
    const values = checked.values;
    const clock = StayDate.bangkokNow(now);
    const today = StayDate.parse(clock.date);
    const events = [];
    const ninetyDay = StayRules.ninetyDay(values, today, events);
    const tm30 = StayRules.tm30(values, clock, events);
    const permission = StayRules.permission(values, today, events);
    const reEntry = StayRules.reEntry(values);
    events.sort(StayRules.byDate);
    const timeline = [];
    for (const event of events) {
      const day = StayDate.parse(event.date);
      if (day >= today && day <= today + StayRules.TIMELINE_DAYS) {
        timeline.push(event);
      }
    }
    const missing = [];
    for (const section of [ninetyDay, tm30, permission, reEntry]) {
      for (const name of section.missing) {
        if (!missing.includes(name)) {
          missing.push(name);
        }
      }
    }
    return {
      ok: true,
      today: {
        ...StayDate.both(today),
        time: clock.time,
        timeZone: "Asia/Bangkok",
      },
      values: values,
      sections: {
        ninetyDay: ninetyDay,
        tm30: tm30,
        permission: permission,
        reEntry: reEntry,
      },
      events: events,
      timeline: timeline,
      timelineDays: StayRules.TIMELINE_DAYS,
      missing: missing,
      disclaimer: StayRules.DISCLAIMER,
      rulesChecked: StayRules.RULES_CHECKED,
    };
  }

  /**
   * Order events by date, then by time, keeping the order they were added in.
   *
   * :param a: An event.
   * :param b: Another event.
   * :return: A negative number when a comes first.
   */
  static byDate(a, b) {
    if (a.date !== b.date) {
      return a.date < b.date ? -1 : 1;
    }
    return (a.time || "") < (b.time || "") ? -1 : (a.time || "") > (b.time || "") ? 1 : 0;
  }

  /**
   * Make an event for the timeline and the calendar file, only when it is today or later.
   *
   * :param events: The list to add to.
   * :param today: Today's day number.
   * :param day: The event's day number.
   * :param kind: The section it belongs to.
   * :param title: What happens that day.
   * :param time: "HH:MM" in Thailand, or "" for an all-day event.
   */
  static addEvent(events, today, day, kind, title, time = "") {
    if (day < today) {
      return;
    }
    events.push({
      ...StayDate.both(day),
      time: time,
      kind: kind,
      title: title,
    });
  }

  /**
   * Build one result section.
   *
   * :param id: The section id.
   * :param title: Its title.
   * :param ruleIds: The rules it applies.
   * :return: The section with status "needs_input" and nothing worked out yet.
   */
  static section(id, title, ruleIds) {
    return {
      id: id,
      title: title,
      status: "needs_input",
      headline: "",
      dates: {},
      details: [],
      missing: [],
      rules: StayRules.rulesFor(ruleIds),
    };
  }

  /**
   * Work out the 90-day report (TM.47).
   *
   * :param values: The checked values.
   * :param today: Today's day number.
   * :param events: The event list to add to.
   * :return: The section.
   */
  static ninetyDay(values, today, events) {
    const section = StayRules.section("ninety_day", "90-day report (TM.47)", [
      "ninety_day_applies",
      "ninety_day_due",
      "ninety_day_in_person",
      "ninety_day_online",
      "ninety_day_first_report",
      "ninety_day_reset",
      "ninety_day_fines",
    ]);
    if (values.staysOver90Days === "no") {
      section.status = "not_needed";
      section.headline = "Not needed: you do not plan to stay more than 90 days in a row.";
      section.details.push("The 90-day report applies only to a stay of more than 90 days in a row. Leaving Thailand resets the count.");
      return section;
    }
    const entry = StayDate.parse(values.entryDate);
    const receipt = StayDate.parse(values.receiptNextDue);
    let due = null;
    if (receipt !== null && (entry === null || entry <= receipt - 90)) {
      due = receipt;
      section.basis = "receipt";
      section.details.push("Due date taken from your last TM.47 receipt.");
    } else if (entry !== null) {
      due = entry + 90;
      section.basis = "entry_plus_90";
      if (receipt !== null) {
        section.details.push("Your receipt is from before your last entry. Leaving Thailand resets the count, so the due date counts from your last entry instead.");
      }
      section.details.push("Assumption: with no newer receipt, the due date is 90 days after your last entry. Check it with your office. Your first report is usually made in person.");
    } else {
      section.missing.push("entryDate");
      section.headline = "Give your last entry date, or the next due date on your last TM.47 receipt.";
      return section;
    }
    const opens = due - 15;
    const onlineCloses = due - 7;
    const inPersonCloses = due + 7;
    section.dates = {
      due: StayDate.both(due),
      windowOpens: StayDate.both(opens),
      safeOnlineCloses: StayDate.both(onlineCloses),
      inPersonCloses: StayDate.both(inPersonCloses),
    };
    section.daysUntilDue = due - today;
    section.inPersonWindow = `${StayDate.label(opens)} to ${StayDate.label(inPersonCloses)}`;
    section.safeOnlineWindow = `${StayDate.label(opens)} to ${StayDate.label(onlineCloses)}`;
    section.onlineNote = "Sources disagree on when online reporting closes: some say 7 days after the due date, newer guides say 7 days before it. The safe online window above meets both.";
    if (today < opens) {
      section.status = "upcoming";
      section.headline = `Due ${StayDate.label(due)}. You can report from ${StayDate.label(opens)}.`;
    } else if (today <= onlineCloses) {
      section.status = "window_open";
      section.headline = `Due ${StayDate.label(due)}. Report now: online until ${StayDate.label(onlineCloses)} (safe window), or in person until ${StayDate.label(inPersonCloses)}.`;
    } else if (today <= inPersonCloses) {
      section.status = "in_person_now";
      section.headline = `Due ${StayDate.label(due)}. The safe online window has closed: report in person by ${StayDate.label(inPersonCloses)}.`;
    } else {
      section.status = "past_due";
      section.headline = `The due date ${StayDate.label(due)} has passed. If you reported, enter the next due date from your newest receipt. If not, report in person now: late reports cost 2,000 THB (per guides).`;
    }
    if (values.staysOver90Days !== "yes") {
      section.details.push("This applies only if you stay more than 90 days in a row. Leaving Thailand resets the count.");
    }
    const until = StayDate.parse(values.permittedUntil);
    if (until !== null && until < due) {
      section.details.push(`Your permission to stay ends on ${StayDate.label(until)}, before this due date. You report only if you extend and stay past the due date.`);
    }
    StayRules.addEvent(events, today, opens, "ninety_day", "90-day report: reporting window opens (online and in person)");
    StayRules.addEvent(events, today, onlineCloses, "ninety_day", "90-day report: last day of the safe online window");
    StayRules.addEvent(events, today, due, "ninety_day", "90-day report due");
    StayRules.addEvent(events, today, inPersonCloses, "ninety_day", "90-day report: in-person window closes, late fine after this");
    return section;
  }

  /**
   * Work out the TM30 deadline: 24 hours after arrival at the address.
   *
   * :param values: The checked values.
   * :param clock: The date and time now in Thailand.
   * :param events: The event list to add to.
   * :return: The section.
   */
  static tm30(values, clock, events) {
    const section = StayRules.section("tm30", "TM30 (notice of residence)", [
      "tm30_deadline",
      "tm30_fines",
      "tm30_practice",
    ]);
    const arrival = StayDate.parse(values.addressArrivalDate);
    if (arrival === null) {
      section.missing.push("addressArrivalDate");
      section.headline = "Give the date you arrived at your current address.";
      return section;
    }
    const today = StayDate.parse(clock.date);
    const deadline = arrival + 1;
    const time = values.addressArrivalTime;
    section.responsible = "The house owner, landlord or hotel files it, not the foreigner.";
    section.dates = {
      arrival: {
        ...StayDate.both(arrival),
        time: time,
      },
      deadline: {
        ...StayDate.both(deadline),
        time: time,
      },
    };
    const when = time
      ? `${StayDate.label(deadline)} at ${time} (Thailand time)`
      : `${StayDate.label(deadline)}, at the same time of day you arrived`;
    section.deadlineText = when;
    let passed = today > deadline;
    if (time) {
      const minutesLeft = (deadline - today) * 1440 + StayDate.parseTime(time) - StayDate.parseTime(clock.time);
      passed = minutesLeft < 0;
      if (!passed) {
        section.hoursLeft = Math.floor(minutesLeft / 60);
      }
    }
    if (passed) {
      section.status = "past_deadline";
      section.headline = `The 24-hour TM30 deadline was ${when}. The owner should file it now: the fine falls on the owner.`;
    } else {
      section.status = "upcoming";
      section.headline = `TM30 within 24 hours of arrival: by ${when}. The owner, landlord or hotel files it.`;
    }
    section.details.push("Fines fall on the owner: up to 2,000 THB, or 2,000 to 10,000 THB for a hotel manager (Immigration Act section 77).");
    section.details.push("Many offices expect a new TM30 after you return from abroad or from another province. Ask your office.");
    StayRules.addEvent(events, today, deadline, "tm30", "TM30 deadline: the owner, landlord or hotel notifies immigration", time);
    return section;
  }

  /**
   * Work out the permission to stay: days left, or the overstay fine so far.
   *
   * :param values: The checked values.
   * :param today: Today's day number.
   * :param events: The event list to add to.
   * :return: The section.
   */
  static permission(values, today, events) {
    const section = StayRules.section("permission", "Permission to stay", [
      "permission_end",
      "overstay_fine",
    ]);
    const until = StayDate.parse(values.permittedUntil);
    if (until === null) {
      section.missing.push("permittedUntil");
      section.headline = "Give the \"permitted to stay until\" date from your stamp or extension.";
      return section;
    }
    const extensionFrom = until - 30;
    section.dates = {
      permittedUntil: StayDate.both(until),
      extensionApplicationsFrom: StayDate.both(extensionFrom),
    };
    section.daysLeft = until - today;
    if (section.daysLeft < 0) {
      const days = today - until;
      section.overstayDays = days;
      section.overstayFineTHB = Math.min(days * StayRules.OVERSTAY_THB_PER_DAY, StayRules.OVERSTAY_CAP_THB);
      section.status = "overstay";
      section.headline = `Overstay: ${days} day${days === 1 ? "" : "s"} past ${StayDate.label(until)}. The fine so far is ${StayRules.thb(section.overstayFineTHB)} (500 THB a day, capped at 20,000 THB).`;
      section.details.push("Longer overstays can lead to a ban on entering Thailand. Contact your immigration office.");
    } else {
      const left = section.daysLeft === 0 ? "Today is the last day" : `${section.daysLeft} day${section.daysLeft === 1 ? "" : "s"} left`;
      section.status = section.daysLeft <= 30 ? "act_soon" : "ok";
      section.headline = `${left}: permitted to stay until ${StayDate.label(until)}.`;
      section.details.push(`Extensions must be applied for before that date. Many offices accept applications from about ${StayDate.label(extensionFrom)}: check your office.`);
      section.details.push("Overstaying costs 500 THB a day, capped at 20,000 THB. Longer overstays can lead to an entry ban.");
    }
    // Ready-made totals, so an assistant quotes the fine for N days instead of multiplying itself.
    section.overstayFineTable = [1, 2, 3, 5, 7, 10, 14, 30, 40, 60].map((d) => ({
      days: d,
      fineTHB: Math.min(d * StayRules.OVERSTAY_THB_PER_DAY, StayRules.OVERSTAY_CAP_THB),
    }));
    StayRules.addEvent(events, today, extensionFrom, "permission", "Extension applications: many offices accept them from about this date (check your office)");
    StayRules.addEvent(events, today, until, "permission", "Last day of your permission to stay");
    return section;
  }

  /**
   * Say whether the re-entry permit warning applies.
   *
   * :param values: The checked values.
   * :return: The section.
   */
  static reEntry(values) {
    const section = StayRules.section("re_entry", "Re-entry permit", ["re_entry_permit"]);
    if (values.holdsExtension === "yes" && values.travelAbroad === "yes") {
      section.status = "warning";
      section.headline = "Get a re-entry permit before you leave. Without one, your extension or non-immigrant permission is cancelled when you leave Thailand.";
    } else if (values.holdsExtension === "yes") {
      section.status = "info";
      section.headline = "If you travel abroad, get a re-entry permit first. Without one, your permission is cancelled when you leave.";
      if (!values.travelAbroad || values.travelAbroad === "unsure") {
        section.missing.push("travelAbroad");
      }
    } else if (values.holdsExtension === "no") {
      section.status = "not_needed";
      section.headline = "This warning is for people with an extension of stay or a non-immigrant permission.";
    } else {
      section.missing.push("holdsExtension");
      section.headline = "Say whether you hold an extension of stay or a non-immigrant permission.";
      return section;
    }
    if (values.travelAbroad === "yes") {
      section.details.push("Leaving Thailand also resets your 90-day report count.");
    }
    return section;
  }

  /**
   * Write an amount in Thai baht, such as "2,000 THB".
   *
   * :param amount: The whole amount.
   * :return: The text.
   */
  static thb(amount) {
    return `${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} THB`;
  }
}
