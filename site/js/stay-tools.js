// The two reads Stay Clock offers its own assistant and shares with other agent sites.
// site-actions.js and bridge/bridge-actions.js both build them from here, so the names,
// descriptions and inputs are the same in both places, and the network's instructions
// fit both. No page code: the bridge frame has no page.
import { StayRules } from "./stay-rules.js";

/**
 * Builds the shared read actions' definitions.
 */
export class StayTools {
  /**
   * Describe one calculator field.
   *
   * :param name: The field name.
   * :return: Its schema.
   */
  static field(name) {
    if (StayRules.CHOICE_FIELDS.includes(name)) {
      return {
        type: "string",
        enum: StayRules.CHOICES,
        description: `${StayRules.FIELDS[name]} As the visitor said; leave out if they did not say.`,
      };
    }
    if (name === "addressArrivalTime") {
      return {
        type: "string",
        maxLength: 5,
        description: "24-hour time HH:MM in Thailand, such as 14:00. Leave out if unknown.",
      };
    }
    return {
      type: "string",
      format: "date",
      description: `${StayRules.FIELDS[name]}, YYYY-MM-DD, exactly as the visitor gave it.`,
    };
  }

  /**
   * The calculator's input schema: every field optional.
   *
   * :return: The schema.
   */
  static calculatorSchema() {
    const properties = {};
    for (const name of Object.keys(StayRules.FIELDS)) {
      properties[name] = StayTools.field(name);
    }
    return {
      type: "object",
      additionalProperties: false,
      properties: properties,
    };
  }

  /**
   * Describe calculate_dates, without its effect, availability or handler.
   *
   * :return: Its name, description and input schema.
   */
  static calculateDates() {
    return {
      name: "calculate_dates",
      description: "Work out a foreigner's Thai immigration dates from dates they gave: 90-day report (TM.47) due date and windows, TM30 deadline, days left on the permission to stay or the overstay fine, re-entry permit warning, and a timeline of the next 120 days, each with its rules and source links. Today's date in Thailand is in the result. Every date, day count and fine you give must come from this result: call it again whenever a date changes. All fields are optional; the result lists missing fields. Changes nothing. Returns ok false with a reason for a date that makes no sense.",
      inputSchema: StayTools.calculatorSchema(),
    };
  }

  /**
   * Describe get_rules_and_sources, without its effect, availability or handler.
   *
   * :return: Its name, description and input schema.
   */
  static rulesAndSources() {
    return {
      name: "get_rules_and_sources",
      description: "Read every rule Stay Clock applies, each with its source links (official Immigration Bureau pages and expat guides), where sources disagree, and the disclaimer. Call it to explain or cite a rule, or to give the official links. Changes nothing.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
    };
  }

  /**
   * Run the calculator for an action, counting from now.
   *
   * :param args: The validated arguments.
   * :return: The calculator's result.
   */
  static runCalculator(args) {
    return StayRules.calculate(args, StayRules.clock());
  }

  /**
   * Read the rules and sources for an action.
   *
   * :return: The rules, sources and disclaimer.
   */
  static runRules() {
    return StayRules.rulesAndSources();
  }
}
