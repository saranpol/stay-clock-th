// Registers Baan Suan's desk operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
// Each action wraps a method of the running desk page (App.page). No rule is copied here.
// No action takes a guest's name, passport number or contact detail: the desk never
// asks for one.
import { App } from "./js/app.js";
import { CheckInRules, GuesthouseData } from "./js/guesthouse.js";

/**
 * Describes the desk page's operations as actions the agent can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.stayClockLinkAction());
    actions.register(SiteActions.fillFormAction());
    actions.register(SiteActions.recordAction());
  }

  /**
   * The check-in fields, all optional here.
   *
   * :return: The schema's properties.
   */
  static fields() {
    return {
      arrivalDate: {
        type: "string",
        format: "date",
        description: "Date the guest arrived, YYYY-MM-DD: today's date from website_get_guesthouse_state, or the date the owner gave.",
      },
      arrivalTime: {
        type: "string",
        maxLength: 5,
        description: "Time the guest arrived, 24-hour HH:MM, as the owner gave it.",
      },
      nationality: {
        type: "string",
        enum: CheckInRules.NATIONALITIES,
        description: "foreign or thai, as the owner said.",
      },
      roomId: {
        type: "string",
        enum: GuesthouseData.roomIds(),
        description: "Room id from website_get_guesthouse_state.",
      },
    };
  }

  /**
   * Read the desk page's state.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_guesthouse_state",
      description: "Read today's date and time in Chiang Mai, the rooms, the check-in form, the last 10 check-ins in the desk log and the page's facts, with the Stay Clock link. Call it before answering about rooms or check-ins, and again in each turn that needs it: the owner can also use the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readState,
    };
  }

  /**
   * Return a fresh copy of the page state.
   *
   * :return: The page state.
   */
  static readState() {
    return App.page.getState();
  }

  /**
   * Build the link that opens Stay Clock's timeline with a guest's arrival filled in.
   *
   * :return: The action definition.
   */
  static stayClockLinkAction() {
    const fields = SiteActions.fields();
    return {
      name: "get_stay_clock_link",
      description: "Build the link that opens Stay Clock's calculator with a foreign guest's arrival filled in, showing the TM30 deadline and the full timeline. Changes nothing. Call it in the same reply as your Stay Clock request, with the same arrival, and give its url with its text after Stay Clock answers.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["arrivalDate"],
        properties: {
          arrivalDate: fields.arrivalDate,
          arrivalTime: fields.arrivalTime,
        },
      },
      execute: SiteActions.stayClockLink,
    };
  }

  /**
   * Build the link through the page's own method.
   *
   * :param args: The validated arrival.
   * :return: {ok, text, url}, or a refusal.
   */
  static stayClockLink(args) {
    return App.page.stayClockLink(args);
  }

  /**
   * Put a check-in in the page's form without recording it.
   *
   * :return: The action definition.
   */
  static fillFormAction() {
    return {
      name: "fill_check_in_form",
      description: "Call it only when the visitor asks to put a check-in in the form. Sets the fields given, keeps the others, and records nothing: the owner checks the form and presses Record check-in. Returns the form, or ok false with a reason and nothing changed.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: SiteActions.fields(),
      },
      execute: SiteActions.fillForm,
    };
  }

  /**
   * Fill the form through the page's own method.
   *
   * :param args: The validated fields.
   * :return: The page's receipt.
   */
  static fillForm(args) {
    return App.page.fillForm(args);
  }

  /**
   * Record a check-in in the desk log, after the owner confirms.
   *
   * :return: The action definition.
   */
  static recordAction() {
    return {
      name: "record_check_in",
      description: "Record a check-in in the desk log; it cannot be edited or removed. First get the arrival date and time, foreign or Thai, and the room; never ask for a name or passport. The browser asks the owner to confirm. Returns the reference and the next step, or ok false with a reason.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["arrivalDate", "arrivalTime", "nationality", "roomId"],
        properties: SiteActions.fields(),
      },
      execute: SiteActions.record,
    };
  }

  /**
   * Record through the same method the page's own form uses.
   *
   * :param args: The validated, confirmed arguments.
   * :return: The receipt, or {ok: false, reason} when the desk refuses it.
   */
  static record(args) {
    return App.page.recordCheckIn(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
