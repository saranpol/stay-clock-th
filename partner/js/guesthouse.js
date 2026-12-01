// Baan Suan Guesthouse's data and check-in rules. Plain data and pure functions, with no
// page: the desk page, the assistant's actions and the tests all use this one module.
// Baan Suan is a fictional guesthouse, made to show one agent website calling another.

/**
 * The guesthouse's rooms and the page's facts. The page renders them, and the
 * assistant's state read returns them, so both say the same.
 */
export class GuesthouseData {
  /**
   * The rooms.
   */
  static ROOMS = [
    {
      id: "garden-room",
      name: "Garden Room",
      guests: 2,
      about: "Ground floor, opens onto the mango garden. Step-free.",
    },
    {
      id: "teak-room",
      name: "Teak Room",
      guests: 2,
      about: "Old teak walls and a reading nook, first floor.",
    },
    {
      id: "family-room",
      name: "Family Room",
      guests: 4,
      about: "A double and two singles, with a small terrace.",
    },
    {
      id: "rooftop-room",
      name: "Rooftop Room",
      guests: 2,
      about: "Top floor with a view of Doi Suthep. Stairs only.",
    },
  ];

  /**
   * Facts the page shows, with their links.
   */
  static FACTS = {
    stayClock: {
      text: "Stay Clock, a free calculator of Thai immigration dates for foreigners",
      href: "https://saranpol.github.io/stay-clock-th/",
    },
    contact: "Front desk, 7:00 to 22:00, in the garden building. This is a fictional guesthouse: there is no real phone or address.",
    demoNote: "This desk page is a demo. Check-ins are kept only in this browser, and no immigration form is filed.",
  };

  /**
   * Look up a room.
   *
   * :param id: The room id.
   * :return: The room, or null.
   */
  static room(id) {
    for (const room of GuesthouseData.ROOMS) {
      if (room.id === id) {
        return room;
      }
    }
    return null;
  }

  /**
   * List the room ids.
   *
   * :return: The ids, in page order.
   */
  static roomIds() {
    return GuesthouseData.ROOMS.map(GuesthouseData.roomId);
  }

  /**
   * Read a room's id.
   *
   * :param room: A room.
   * :return: Its id.
   */
  static roomId(room) {
    return room.id;
  }
}

/**
 * Dates and times in Chiang Mai (Asia/Bangkok, UTC+7 all year), as "YYYY-MM-DD" and "HH:MM".
 */
export class DeskClock {
  /**
   * The weekday names, Sunday first.
   */
  static WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  /**
   * The month names.
   */
  static MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /**
   * The clock the desk counts from. Tests replace it to pin today's date.
   *
   * :return: The current moment.
   */
  static now() {
    return new Date();
  }

  /**
   * Read today's date and the time in Thailand.
   *
   * :return: {date, label, time, timeZone}.
   */
  static today() {
    const shifted = new Date(DeskClock.now().getTime() + 7 * 3600000).toISOString();
    const date = shifted.slice(0, 10);
    return {
      date: date,
      label: DeskClock.label(date),
      time: shifted.slice(11, 16),
      timeZone: "Asia/Bangkok",
    };
  }

  /**
   * Turn "YYYY-MM-DD" into a day number.
   *
   * :param text: The date.
   * :return: The day number, or null when it is not a real date.
   */
  static day(text) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ""));
    if (!match) {
      return null;
    }
    const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    const back = new Date(ms).toISOString().slice(0, 10);
    return back === match[0] ? Math.round(ms / 86400000) : null;
  }

  /**
   * Give a date as people read it, such as "Wed 2 Dec 2026".
   *
   * :param text: The date, "YYYY-MM-DD".
   * :return: The label.
   */
  static label(text) {
    const date = new Date(`${text}T00:00:00Z`);
    return `${DeskClock.WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${DeskClock.MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  }
}

/**
 * The desk's check-in rules. A check-in holds no name, passport or contact detail: only
 * when the guest arrived, whether they are foreign or Thai, and the room.
 */
export class CheckInRules {
  /**
   * The nationality answers the form takes.
   */
  static NATIONALITIES = ["foreign", "thai"];

  /**
   * How many days back a check-in may be recorded.
   */
  static MAX_DAYS_BACK = 30;

  /**
   * Check one field's format, for a form that may still be partly empty.
   *
   * :param name: The field name.
   * :param value: Its value.
   * :return: A refusal, or null when the value is empty or well formed.
   */
  static checkField(name, value) {
    if (value === "" || value === undefined) {
      return null;
    }
    if (name === "arrivalDate" && DeskClock.day(value) === null) {
      return CheckInRules.refuse(name, "Arrival date: give a real date as YYYY-MM-DD.");
    }
    if (name === "arrivalTime" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      return CheckInRules.refuse(name, "Arrival time: give a 24-hour time as HH:MM, such as 14:00.");
    }
    if (name === "nationality" && !CheckInRules.NATIONALITIES.includes(value)) {
      return CheckInRules.refuse(name, "Nationality: choose foreign or Thai.");
    }
    if (name === "roomId" && GuesthouseData.room(value) === null) {
      return CheckInRules.refuse(name, "Room: choose one of the guesthouse's rooms.");
    }
    return null;
  }

  /**
   * Check a whole check-in before it is recorded.
   *
   * :param input: arrivalDate, arrivalTime, nationality and roomId.
   * :return: {ok: true, checkIn} with trimmed values, or {ok: false, reason, field}.
   */
  static check(input) {
    const checkIn = {
      arrivalDate: String(input.arrivalDate || "").trim(),
      arrivalTime: String(input.arrivalTime || "").trim(),
      nationality: String(input.nationality || "").trim(),
      roomId: String(input.roomId || "").trim(),
    };
    const labels = {
      arrivalDate: "Give the arrival date.",
      arrivalTime: "Give the arrival time.",
      nationality: "Choose foreign or Thai.",
      roomId: "Choose the room.",
    };
    for (const [name, value] of Object.entries(checkIn)) {
      if (!value) {
        return CheckInRules.refuse(name, labels[name]);
      }
      const refusal = CheckInRules.checkField(name, value);
      if (refusal) {
        return refusal;
      }
    }
    const today = DeskClock.day(DeskClock.today().date);
    const arrival = DeskClock.day(checkIn.arrivalDate);
    if (arrival > today) {
      return CheckInRules.refuse("arrivalDate", "The arrival date is after today. Record a check-in on the day the guest arrives.");
    }
    if (arrival < today - CheckInRules.MAX_DAYS_BACK) {
      return CheckInRules.refuse("arrivalDate", "That arrival is more than 30 days ago. Keep older check-ins in your paper register.");
    }
    return {
      ok: true,
      checkIn: checkIn,
    };
  }

  /**
   * Build a refusal.
   *
   * :param field: The field at fault.
   * :param reason: What is wrong.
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
   * Say what the desk should do next for a guest. The deadline itself comes from Stay
   * Clock, which this site links to and its assistant asks.
   *
   * :param checkIn: A checked check-in.
   * :return: The note and, for a foreign guest, a Stay Clock link with the arrival filled in.
   */
  static nextStep(checkIn) {
    if (checkIn.nationality !== "foreign") {
      return {
        note: "Thai guest: no TM30 notice.",
        stayClockLink: "",
      };
    }
    return {
      note: "Foreign guest: the owner must send a TM30 notice to immigration within 24 hours of arrival. Check the exact deadline in Stay Clock.",
      stayClockLink: CheckInRules.stayClockLink(checkIn.arrivalDate, checkIn.arrivalTime),
    };
  }

  /**
   * Build the Stay Clock link that opens its calculator with an arrival filled in, so
   * the owner sees the TM30 deadline and the full timeline there.
   *
   * :param arrivalDate: The arrival date, YYYY-MM-DD.
   * :param arrivalTime: The arrival time, HH:MM, or "" when unknown.
   * :return: The link.
   */
  static stayClockLink(arrivalDate, arrivalTime) {
    const query = new URLSearchParams({addressArrivalDate: arrivalDate});
    if (arrivalTime) {
      query.set("addressArrivalTime", arrivalTime);
    }
    return `${GuesthouseData.FACTS.stayClock.href}?${query}`;
  }
}
