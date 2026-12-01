// The Stay Clock page: reads the calculator form, shows the results, saves dates in this
// browser and builds the calendar file. The page's own buttons and the assistant's
// actions call the same methods, so both follow one set of rules (stay-rules.js).
import { StayIcs } from "./stay-ics.js";
import { StayDate, StayRules, StaySources } from "./stay-rules.js";

/**
 * The running page. One instance, created by app.js and exported as App.page.
 *
 * Operations return {ok: false, reason, field} when they refuse, before changing
 * anything. They never move focus: the visitor may be typing in the chat. The page's
 * own handlers do that.
 */
export class StayPage {
  /**
   * The localStorage key for saved dates.
   */
  static STORAGE_KEY = "stay-clock-dates-v1";

  /**
   * Each calculator field and the id of its input.
   */
  static INPUTS = {
    entryDate: "entry-date",
    permittedUntil: "permitted-until",
    receiptNextDue: "receipt-next-due",
    staysOver90Days: "stays-over-90",
    addressArrivalDate: "address-arrival-date",
    addressArrivalTime: "address-arrival-time",
    holdsExtension: "holds-extension",
    travelAbroad: "travel-abroad",
  };

  /**
   * Each result section and the id prefix of its card.
   */
  static CARDS = {
    ninetyDay: "ninety",
    tm30: "tm30",
    permission: "permission",
    reEntry: "reentry",
  };

  /**
   * The words on each status badge.
   */
  static STATUS_TEXT = {
    needs_input: "Needs a date",
    not_needed: "Not needed",
    upcoming: "Coming up",
    window_open: "Report now",
    in_person_now: "In person now",
    past_due: "Past due",
    past_deadline: "Deadline passed",
    ok: "On track",
    act_soon: "Act soon",
    overstay: "Overstay",
    warning: "Warning",
    info: "Good to know",
  };

  /**
   * The label of each date a section returns.
   */
  static DATE_LABELS = {
    due: "Due date",
    windowOpens: "Window opens",
    safeOnlineCloses: "Safe online window ends",
    inPersonCloses: "In-person window ends",
    arrival: "Arrived at the address",
    deadline: "TM30 deadline",
    permittedUntil: "Permitted to stay until",
    extensionApplicationsFrom: "Extension applications from about",
  };

  /**
   * Find the browser's local storage, if the page may use it.
   *
   * :return: The storage, or null when the browser refuses it.
   */
  static browserStorage() {
    try {
      return globalThis.localStorage || null;
    } catch (error) {
      return null;
    }
  }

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
    for (const [name, id] of Object.entries(StayPage.INPUTS)) {
      this.inputs[name] = doc.getElementById(id);
    }
    this.form = doc.getElementById("dates-form");
    this.formError = doc.getElementById("form-error");
    this.todayLabel = doc.getElementById("today-label");
    this.savedNote = doc.getElementById("saved-note");
    this.icsLink = doc.getElementById("ics-link");
    this.icsNote = doc.getElementById("ics-note");
    this.timelineList = doc.getElementById("timeline-list");
    this.timelineEmpty = doc.getElementById("timeline-empty");
    this.icsUrl = null;
    this.icsText = "";
    this.icsEvents = [];
    // The example's values while they fill the form, so its label shows only until the
    // visitor changes a field.
    this.example = null;
  }

  /**
   * Show the rules and sources, put saved or linked dates in the form, connect the
   * page's own controls and show the results.
   *
   * :param search: The page address's query, such as "?addressArrivalDate=2026-12-02",
   *   whose calculator fields fill the form. Saved dates are used when it has none.
   * :return: This page.
   */
  start(search = "") {
    this.renderRules();
    this.renderSources();
    const linked = StayPage.valuesFromQuery(search);
    const saved = this.savedValues();
    if (Object.keys(linked).length) {
      this.writeForm({...StayRules.emptyValues(), ...linked});
    } else if (saved) {
      this.writeForm(saved.values);
    }
    this.showSaved(saved);
    this.form.addEventListener("submit", this.onSubmit.bind(this));
    this.form.addEventListener("input", this.onInput.bind(this));
    this.doc.getElementById("save-dates").addEventListener("click", this.onSave.bind(this));
    this.doc.getElementById("forget-dates").addEventListener("click", this.onForget.bind(this));
    this.doc.getElementById("make-ics").addEventListener("click", this.onMakeIcs.bind(this));
    this.doc.getElementById("try-example").addEventListener("click", this.onExample.bind(this));
    this.doc.getElementById("try-example-results").addEventListener("click", this.onExample.bind(this));
    this.doc.getElementById("rules-checked").textContent = StayRules.RULES_CHECKED;
    this.render();
    return this;
  }

  /**
   * Read calculator fields from a page address's query.
   *
   * :param search: The query, with or without "?".
   * :return: The fields it names, by name.
   */
  static valuesFromQuery(search) {
    const values = {};
    const params = new URLSearchParams(String(search || ""));
    for (const name of Object.keys(StayPage.INPUTS)) {
      const value = params.get(name);
      if (value !== null) {
        values[name] = value.slice(0, 20);
      }
    }
    return values;
  }

  /**
   * Read the form as it is now.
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
   * Put values in the form.
   *
   * :param values: Each field's text.
   */
  writeForm(values) {
    for (const [name, input] of Object.entries(this.inputs)) {
      input.value = values[name] === undefined ? "" : String(values[name]);
    }
  }

  /**
   * Give the page's state for the assistant: today, the form, the saved dates and the
   * calendar file.
   *
   * :return: Plain data.
   */
  getState() {
    const clock = StayDate.bangkokNow(StayRules.clock());
    const saved = this.savedValues();
    return {
      today: {
        ...StayDate.both(StayDate.parse(clock.date)),
        time: clock.time,
        timeZone: "Asia/Bangkok",
      },
      form: this.readForm(),
      savedInThisBrowser: saved !== null,
      savedAt: saved ? saved.savedAt : "",
      calendarFile: {
        ready: this.icsText !== "",
        fileName: StayIcs.FILE_NAME,
        reminders: this.icsEvents.length,
      },
    };
  }

  /**
   * Work out the dates in the form and show them. A refusal shows its reason by the form.
   *
   * :return: The calculator's result, or its refusal.
   */
  render() {
    const result = StayRules.calculate(this.readForm(), StayRules.clock());
    for (const input of Object.values(this.inputs)) {
      input.setCustomValidity("");
    }
    if (!result.ok) {
      this.formError.textContent = result.reason;
      this.formError.hidden = false;
      this.inputs[result.field].setCustomValidity(result.reason);
      return result;
    }
    this.clearError();
    this.todayLabel.textContent = `${result.today.label}, ${result.today.time}`;
    for (const [key, prefix] of Object.entries(StayPage.CARDS)) {
      this.renderCard(prefix, result.sections[key]);
    }
    this.renderTimeline(result.timeline);
    let empty = true;
    for (const key of Object.keys(StayPage.CARDS)) {
      if (result.sections[key].status !== "needs_input") {
        empty = false;
      }
    }
    this.doc.getElementById("results-empty").hidden = !empty;
    const showingExample = this.example !== null && JSON.stringify(this.readForm()) === JSON.stringify(this.example);
    this.doc.getElementById("example-banner").hidden = !showingExample;
    this.doc.getElementById("example-form-banner").hidden = !showingExample;
    return result;
  }

  /**
   * Fill the form with a realistic example stay, counted from today, and show its
   * results, labelled as an example.
   *
   * :return: {ok: true, form}.
   */
  fillExample() {
    this.example = StayRules.exampleValues(StayRules.clock());
    this.writeForm(this.example);
    this.render();
    return {
      ok: true,
      form: this.readForm(),
    };
  }

  /**
   * Show one result section in its card.
   *
   * :param prefix: The card's id prefix.
   * :param section: The section from the calculator.
   */
  renderCard(prefix, section) {
    const card = this.doc.getElementById(`${prefix}-card`);
    card.setAttribute("data-status", section.status);
    this.doc.getElementById(`${prefix}-status`).textContent = StayPage.STATUS_TEXT[section.status] || section.status;
    this.doc.getElementById(`${prefix}-headline`).textContent = section.headline;
    const dates = [];
    for (const [key, value] of Object.entries(section.dates)) {
      const term = this.doc.createElement("dt");
      term.textContent = StayPage.DATE_LABELS[key] || key;
      const description = this.doc.createElement("dd");
      description.textContent = value.time ? `${value.label}, ${value.time}` : value.label;
      dates.push(term, description);
    }
    this.doc.getElementById(`${prefix}-dates`).replaceChildren(...dates);
    const notes = [];
    for (const line of [section.responsible, section.onlineNote, ...section.details]) {
      if (line) {
        const item = this.doc.createElement("li");
        item.textContent = line;
        notes.push(item);
      }
    }
    this.doc.getElementById(`${prefix}-details`).replaceChildren(...notes);
    const rules = [];
    for (const rule of section.rules) {
      const item = this.doc.createElement("li");
      item.append(rule.rule, " ", ...this.sourceLinks(rule.sources));
      rules.push(item);
    }
    this.doc.getElementById(`${prefix}-rules`).replaceChildren(...rules);
  }

  /**
   * Make the source links for one rule, such as "[Thaiger] [Duolexx]".
   *
   * :param sources: The rule's sources.
   * :return: The link elements.
   */
  sourceLinks(sources) {
    const links = [];
    for (const source of sources) {
      const link = this.doc.createElement("a");
      link.setAttribute("href", source.url);
      link.setAttribute("rel", "noopener");
      link.setAttribute("class", "source-link");
      link.textContent = source.short;
      links.push(link);
    }
    return links;
  }

  /**
   * Show the next 120 days.
   *
   * :param timeline: The events from the calculator.
   */
  renderTimeline(timeline) {
    const items = [];
    for (const event of timeline) {
      const item = this.doc.createElement("li");
      item.setAttribute("data-kind", event.kind);
      const when = this.doc.createElement("time");
      when.setAttribute("datetime", event.date);
      when.textContent = event.time ? `${event.label}, ${event.time}` : event.label;
      const what = this.doc.createElement("span");
      what.textContent = event.title;
      item.append(when, what);
      items.push(item);
    }
    this.timelineList.replaceChildren(...items);
    this.timelineEmpty.hidden = items.length > 0;
  }

  /**
   * Show every rule, grouped by topic, from the same data the calculator uses.
   */
  renderRules() {
    const groups = [];
    let list = null;
    let topic = "";
    for (const rule of StayRules.rulesAndSources().rules) {
      if (rule.topic !== topic) {
        topic = rule.topic;
        const heading = this.doc.createElement("h3");
        heading.textContent = topic;
        list = this.doc.createElement("ul");
        groups.push(heading, list);
      }
      const item = this.doc.createElement("li");
      item.append(rule.rule, " ", ...this.sourceLinks(rule.sources));
      list.append(item);
    }
    this.doc.getElementById("rules-list").replaceChildren(...groups);
  }

  /**
   * Show every source with a link.
   */
  renderSources() {
    const items = [];
    for (const source of StaySources.LIST) {
      const item = this.doc.createElement("li");
      const link = this.doc.createElement("a");
      link.setAttribute("href", source.url);
      link.setAttribute("rel", "noopener");
      link.textContent = source.title;
      const kind = this.doc.createElement("span");
      kind.setAttribute("class", `source-kind ${source.kind}`);
      kind.textContent = {official: "Official", law: "Law text", guide: "Guide"}[source.kind];
      item.append(kind, " ", link);
      items.push(item);
    }
    this.doc.getElementById("sources-list").replaceChildren(...items);
  }

  /**
   * Put the given fields in the form, keep the others, and show the results.
   *
   * :param fields: Some calculator fields, by name.
   * :return: {ok: true, form, headlines}, or {ok: false, reason, field} with the form unchanged.
   */
  fillForm(fields) {
    const merged = {...this.readForm(), ...fields};
    const checked = StayRules.check(merged);
    if (!checked.ok) {
      return checked;
    }
    this.writeForm(checked.values);
    const result = this.render();
    const headlines = {};
    for (const key of Object.keys(StayPage.CARDS)) {
      headlines[key] = result.sections[key].headline;
    }
    return {
      ok: true,
      form: checked.values,
      headlines: headlines,
      note: "The page's calculator now shows these dates and their results.",
    };
  }

  /**
   * Read the saved dates.
   *
   * :return: {values, savedAt}, or null when nothing usable is saved.
   */
  savedValues() {
    if (!this.storage) {
      return null;
    }
    try {
      const saved = JSON.parse(this.storage.getItem(StayPage.STORAGE_KEY) || "null");
      if (!saved || typeof saved.values !== "object") {
        return null;
      }
      const checked = StayRules.check(saved.values);
      return checked.ok ? {values: checked.values, savedAt: String(saved.savedAt || "")} : null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Save the form's dates in this browser only.
   *
   * :return: {ok: true, savedAt, fields}, or {ok: false, reason, field}.
   */
  saveDates() {
    const checked = StayRules.check(this.readForm());
    if (!checked.ok) {
      return checked;
    }
    const fields = [];
    for (const [name, value] of Object.entries(checked.values)) {
      if (value) {
        fields.push(name);
      }
    }
    if (!fields.length) {
      return StayRules.refuse("entryDate", "Nothing to save yet: the calculator form is empty.");
    }
    if (!this.storage) {
      return StayRules.refuse("entryDate", "This browser does not let the page save data. Your dates stay in the form until you close the page.");
    }
    const clock = StayDate.bangkokNow(StayRules.clock());
    const savedAt = `${StayDate.label(StayDate.parse(clock.date))}, ${clock.time}`;
    try {
      this.storage.setItem(StayPage.STORAGE_KEY, JSON.stringify({
        version: 1,
        savedAt: savedAt,
        values: checked.values,
      }));
    } catch (error) {
      return StayRules.refuse("entryDate", "This browser refused to save the dates, for example because its storage is full or private.");
    }
    this.showSaved({savedAt: savedAt});
    this.clearError();
    return {
      ok: true,
      savedAt: savedAt,
      fields: fields,
      note: "Saved in this browser's local storage only. Nothing was sent anywhere. Forget saved dates on the page deletes them.",
    };
  }

  /**
   * Delete the saved dates. The form keeps its values.
   *
   * :return: {ok: true}.
   */
  forgetDates() {
    if (this.storage) {
      this.storage.removeItem(StayPage.STORAGE_KEY);
    }
    this.showSaved(null);
    return {
      ok: true,
    };
  }

  /**
   * Say whether dates are saved.
   *
   * :param saved: {savedAt}, or null.
   */
  showSaved(saved) {
    this.savedNote.textContent = saved
      ? `Your dates are saved in this browser (${saved.savedAt}). Only this browser keeps them.`
      : "Nothing saved. Your dates stay on this page until you close it.";
  }

  /**
   * Build the calendar file from the form's dates and show its download link.
   *
   * :return: {ok: true, fileName, reminders, note}, or {ok: false, reason, field}.
   */
  makeIcs() {
    const now = StayRules.clock();
    const result = StayRules.calculate(this.readForm(), now);
    if (!result.ok) {
      return result;
    }
    if (!result.events.length) {
      return StayRules.refuse(result.missing[0] || "entryDate", "No upcoming dates to remind you of yet. Add your dates to the calculator first.");
    }
    const text = StayIcs.build(result.events, now, StayRules.DISCLAIMER);
    if (this.icsUrl && typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(this.icsUrl);
    }
    this.icsUrl = typeof Blob === "function" && typeof URL.createObjectURL === "function"
      ? URL.createObjectURL(new Blob([text], {type: "text/calendar"}))
      : `data:text/calendar;charset=utf-8,${encodeURIComponent(text)}`;
    this.icsText = text;
    this.icsEvents = result.events;
    this.icsLink.setAttribute("href", this.icsUrl);
    this.icsLink.setAttribute("download", StayIcs.FILE_NAME);
    this.icsLink.textContent = `Download ${StayIcs.FILE_NAME}`;
    this.icsLink.hidden = false;
    this.clearError();
    this.icsNote.textContent = `${result.events.length} reminder${result.events.length === 1 ? "" : "s"} ready. Open the file to add them to your calendar app.`;
    const reminders = [];
    for (const event of result.events) {
      reminders.push({
        date: event.date,
        label: event.label,
        time: event.time,
        title: event.title,
      });
    }
    return {
      ok: true,
      fileName: StayIcs.FILE_NAME,
      reminders: reminders,
      note: "The download link is on the page, next to the calculator. The visitor clicks it to save the file.",
    };
  }

  /**
   * Clear the message the form showed for its last refusal. Focus stays where it is.
   */
  clearError() {
    this.formError.textContent = "";
    this.formError.hidden = true;
  }

  /**
   * Work out the dates when the visitor submits the form.
   *
   * :param event: The submit event.
   */
  onSubmit(event) {
    event.preventDefault();
    const result = this.render();
    if (!result.ok) {
      this.inputs[result.field].focus();
      return;
    }
    this.doc.getElementById("results-heading").focus();
  }

  /**
   * Show the example stay when the visitor presses a "Try an example stay" button, and
   * move to the results.
   */
  onExample() {
    this.fillExample();
    this.doc.getElementById("results-heading").focus();
  }

  /**
   * Update the results as the visitor types.
   */
  onInput() {
    this.render();
  }

  /**
   * Save the dates when the visitor presses the page's button.
   */
  onSave() {
    const result = this.saveDates();
    if (!result.ok) {
      this.formError.textContent = result.reason;
      this.formError.hidden = false;
    }
  }

  /**
   * Delete the saved dates when the visitor presses the page's button.
   */
  onForget() {
    this.forgetDates();
  }

  /**
   * Build the calendar file and start its download when the visitor presses the button.
   */
  onMakeIcs() {
    const result = this.makeIcs();
    if (!result.ok) {
      this.formError.textContent = result.reason;
      this.formError.hidden = false;
      return;
    }
    if (typeof this.icsLink.click === "function") {
      this.icsLink.click();
    }
  }
}
