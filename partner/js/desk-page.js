// Baan Suan's desk page: the rooms, the check-in form and the desk log. The page's own
// form and the assistant's actions call the same methods, so both follow one set of rules
// (guesthouse.js).
import { CheckInRules, DeskClock, GuesthouseData } from "./guesthouse.js";

/**
 * The running desk page. One instance, created by app.js and exported as App.page.
 *
 * Operations return {ok: false, reason, field} when they refuse, before changing
 * anything, and never move focus.
 */
export class DeskPage {
  /**
   * The localStorage key for the demo desk log.
   */
  static STORAGE_KEY = "baan-suan-desk-log-v1";

  /**
   * The words of every link that opens an arrival in Stay Clock.
   */
  static STAY_CLOCK_LINK_TEXT = "Open the full timeline in Stay Clock";

  /**
   * The most check-ins the demo log keeps. The oldest go first.
   */
  static MAX_LOG = 50;

  /**
   * Each form field and the id of its input.
   */
  static INPUTS = {
    arrivalDate: "arrival-date",
    arrivalTime: "arrival-time",
    nationality: "nationality",
    roomId: "room",
  };

  /**
   * Keep the page's elements and storage.
   *
   * :param doc: The page's document.
   * :param storage: localStorage, or null when the browser refuses it.
   */
  constructor(doc, storage) {
    this.doc = doc;
    this.storage = storage;
    this.inputs = {};
    for (const [name, id] of Object.entries(DeskPage.INPUTS)) {
      this.inputs[name] = doc.getElementById(id);
    }
    this.form = doc.getElementById("checkin-form");
    this.formError = doc.getElementById("checkin-error");
    this.result = doc.getElementById("checkin-result");
    this.log = doc.getElementById("checkin-log");
    this.logEmpty = doc.getElementById("log-empty");
    // Kept in memory when the browser refuses storage, so the demo still works.
    this.memoryLog = [];
  }

  /**
   * Show the rooms, the facts and the log, and connect the page's own form.
   *
   * :return: This page.
   */
  start() {
    this.renderRooms();
    this.renderFacts();
    this.inputs.arrivalDate.value = DeskClock.today().date;
    this.form.addEventListener("submit", this.onSubmit.bind(this));
    this.renderLog();
    return this;
  }

  /**
   * Show the rooms in the page and in the form's room list.
   */
  renderRooms() {
    const cards = [];
    const options = [];
    const blank = this.doc.createElement("option");
    blank.value = "";
    blank.textContent = "Choose a room";
    options.push(blank);
    for (const room of GuesthouseData.ROOMS) {
      const card = this.doc.createElement("li");
      const name = this.doc.createElement("h3");
      name.textContent = room.name;
      const about = this.doc.createElement("p");
      about.textContent = `${room.about} Up to ${room.guests} guests.`;
      card.append(name, about);
      cards.push(card);
      const option = this.doc.createElement("option");
      option.value = room.id;
      option.textContent = room.name;
      options.push(option);
    }
    this.doc.getElementById("room-list").replaceChildren(...cards);
    this.inputs.roomId.replaceChildren(...options);
  }

  /**
   * Show the facts, with the Stay Clock link, from GuesthouseData.FACTS.
   */
  renderFacts() {
    const link = this.doc.getElementById("stay-clock-link");
    link.setAttribute("href", GuesthouseData.FACTS.stayClock.href);
    link.textContent = GuesthouseData.FACTS.stayClock.text;
    this.doc.getElementById("contact").textContent = GuesthouseData.FACTS.contact;
    this.doc.getElementById("demo-note").textContent = GuesthouseData.FACTS.demoNote;
  }

  /**
   * Read the form.
   *
   * :return: Each field's text, trimmed.
   */
  readForm() {
    const values = {};
    for (const [name, input] of Object.entries(this.inputs)) {
      values[name] = String(input.value || "").trim();
    }
    return values;
  }

  /**
   * Read the desk log, newest first.
   *
   * :return: The recorded check-ins.
   */
  readLog() {
    if (!this.storage) {
      return [...this.memoryLog];
    }
    try {
      const log = JSON.parse(this.storage.getItem(DeskPage.STORAGE_KEY) || "[]");
      return Array.isArray(log) ? log : [];
    } catch (error) {
      return [];
    }
  }

  /**
   * Give the page's state for the assistant: today, the rooms, the form, the recent
   * check-ins and the page's facts.
   *
   * :return: Plain data. The log holds no name or contact detail, because the desk never
   *   takes one.
   */
  getState() {
    return {
      today: DeskClock.today(),
      rooms: GuesthouseData.ROOMS.map(DeskPage.copy),
      form: this.readForm(),
      recentCheckIns: this.readLog().slice(0, 10),
      pageFacts: {
        stayClock: {...GuesthouseData.FACTS.stayClock},
        contact: GuesthouseData.FACTS.contact,
        demoNote: GuesthouseData.FACTS.demoNote,
      },
    };
  }

  /**
   * Copy one plain object.
   *
   * :param item: The object.
   * :return: A copy.
   */
  static copy(item) {
    return {...item};
  }

  /**
   * Put the given fields in the check-in form and keep the others. Records nothing.
   *
   * :param fields: Some of arrivalDate, arrivalTime, nationality and roomId.
   * :return: {ok: true, form}, or {ok: false, reason, field} with the form unchanged.
   */
  fillForm(fields) {
    for (const [name, value] of Object.entries(fields)) {
      const refusal = CheckInRules.checkField(name, String(value).trim());
      if (refusal) {
        return refusal;
      }
    }
    for (const [name, value] of Object.entries(fields)) {
      this.inputs[name].value = String(value).trim();
      this.inputs[name].setCustomValidity("");
    }
    this.clearError();
    return {
      ok: true,
      form: this.readForm(),
      note: "The check-in form shows these values. Nothing is recorded until the check-in is recorded.",
    };
  }

  /**
   * Give the link that opens Stay Clock with a guest's arrival filled in. Changes nothing.
   *
   * :param input: arrivalDate and, if known, arrivalTime.
   * :return: {ok: true, text, url}, or {ok: false, reason, field}.
   */
  stayClockLink(input) {
    const arrivalDate = String(input.arrivalDate || "").trim();
    const arrivalTime = String(input.arrivalTime || "").trim();
    if (!arrivalDate) {
      return CheckInRules.refuse("arrivalDate", "Give the arrival date.");
    }
    for (const [name, value] of [["arrivalDate", arrivalDate], ["arrivalTime", arrivalTime]]) {
      const refusal = CheckInRules.checkField(name, value);
      if (refusal) {
        return refusal;
      }
    }
    return {
      ok: true,
      text: DeskPage.STAY_CLOCK_LINK_TEXT,
      url: CheckInRules.stayClockLink(arrivalDate, arrivalTime),
    };
  }

  /**
   * Check a check-in without recording it, and say what it would record.
   *
   * :param input: arrivalDate, arrivalTime, nationality and roomId.
   * :return: {ok: true, checkIn, room, arrival, nextStep}, or {ok: false, reason, field}.
   */
  checkCheckIn(input) {
    const checked = CheckInRules.check(input);
    if (!checked.ok) {
      return checked;
    }
    const checkIn = checked.checkIn;
    return {
      ok: true,
      checkIn: checkIn,
      room: GuesthouseData.room(checkIn.roomId).name,
      arrival: `${DeskClock.label(checkIn.arrivalDate)}, ${checkIn.arrivalTime}`,
      nextStep: CheckInRules.nextStep(checkIn),
    };
  }

  /**
   * Record a check-in in the desk log. It cannot be edited or removed afterwards.
   *
   * :param input: arrivalDate, arrivalTime, nationality and roomId.
   * :return: The receipt: {ok: true, reference, room, arrival, nationality, nextStep},
   *   or {ok: false, reason, field} with nothing recorded.
   */
  recordCheckIn(input) {
    const check = this.checkCheckIn(input);
    if (!check.ok) {
      return check;
    }
    const log = this.readLog();
    const today = DeskClock.today();
    const record = {
      reference: `BS-${String(DeskPage.nextNumber(log)).padStart(4, "0")}`,
      ...check.checkIn,
      room: check.room,
      arrival: check.arrival,
      recordedAt: `${today.label}, ${today.time}`,
      nextStep: check.nextStep.note,
      stayClockLink: check.nextStep.stayClockLink,
    };
    const next = [record, ...log].slice(0, DeskPage.MAX_LOG);
    if (this.storage) {
      try {
        this.storage.setItem(DeskPage.STORAGE_KEY, JSON.stringify(next));
      } catch (error) {
        return CheckInRules.refuse("arrivalDate", "This browser refused to save the desk log, for example because its storage is full.");
      }
    } else {
      this.memoryLog = next;
    }
    this.clearError();
    this.renderLog();
    this.showResult(record);
    return {
      ok: true,
      reference: record.reference,
      room: record.room,
      arrival: record.arrival,
      nationality: record.nationality,
      nextStep: record.nextStep,
      stayClockLink: record.stayClockLink,
    };
  }

  /**
   * Work out the next reference number from the log.
   *
   * :param log: The recorded check-ins.
   * :return: One more than the highest number so far.
   */
  static nextNumber(log) {
    let highest = 0;
    for (const record of log) {
      const number = Number(String(record.reference || "").replace(/^BS-/, ""));
      if (Number.isInteger(number) && number > highest) {
        highest = number;
      }
    }
    return highest + 1;
  }

  /**
   * Show the newest check-in where the form's own button shows it.
   *
   * :param record: The recorded check-in.
   */
  showResult(record) {
    const heading = this.doc.createElement("strong");
    heading.textContent = `Recorded ${record.reference}: ${record.nationality === "foreign" ? "foreign" : "Thai"} guest, ${record.room}, arrived ${record.arrival}.`;
    const note = this.doc.createElement("p");
    note.textContent = record.nextStep;
    this.result.replaceChildren(heading, note);
    if (record.stayClockLink) {
      const link = this.doc.createElement("a");
      link.setAttribute("href", record.stayClockLink);
      link.setAttribute("rel", "noopener");
      link.textContent = DeskPage.STAY_CLOCK_LINK_TEXT;
      this.result.append(link);
    }
    this.result.hidden = false;
  }

  /**
   * Show the desk log, newest first.
   */
  renderLog() {
    const items = [];
    for (const record of this.readLog()) {
      const item = this.doc.createElement("li");
      item.setAttribute("data-nationality", record.nationality);
      const ref = this.doc.createElement("span");
      ref.setAttribute("class", "log-ref");
      ref.textContent = record.reference;
      const what = this.doc.createElement("span");
      what.textContent = `${record.arrival} · ${record.room} · ${record.nationality === "foreign" ? "Foreign guest" : "Thai guest"}`;
      item.append(ref, what);
      if (record.stayClockLink) {
        const link = this.doc.createElement("a");
        link.setAttribute("href", record.stayClockLink);
        link.setAttribute("rel", "noopener");
        link.textContent = DeskPage.STAY_CLOCK_LINK_TEXT;
        item.append(link);
      }
      items.push(item);
    }
    this.log.replaceChildren(...items);
    this.logEmpty.hidden = items.length > 0;
  }

  /**
   * Clear the message the form showed for its last refusal. Focus stays where it is.
   */
  clearError() {
    this.formError.textContent = "";
    this.formError.hidden = true;
  }

  /**
   * Record a check-in from the page's own form.
   *
   * :param event: The submit event.
   */
  onSubmit(event) {
    event.preventDefault();
    for (const input of Object.values(this.inputs)) {
      input.setCustomValidity("");
    }
    const receipt = this.recordCheckIn(this.readForm());
    if (!receipt.ok) {
      this.formError.textContent = receipt.reason;
      this.formError.hidden = false;
      this.inputs[receipt.field].setCustomValidity(receipt.reason);
      this.inputs[receipt.field].focus();
      return;
    }
    this.inputs.arrivalTime.value = "";
    this.inputs.nationality.value = "";
    this.inputs.roomId.value = "";
    this.result.focus();
  }
}
