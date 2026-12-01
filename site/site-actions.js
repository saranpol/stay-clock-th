// Registers Stay Clock's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
// Every action wraps a method of the running page (App.page) or the shared calculator
// (js/stay-tools.js). No rule is copied here. Nothing here is irreversible: the page's
// form can be refilled, saved dates can be forgotten, and a calendar file is only offered
// as a download link.
import { App } from "./js/app.js";
import { StayTools } from "./js/stay-tools.js";

/**
 * Describes the page's operations as actions the agent can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.calculateAction());
    actions.register(SiteActions.rulesAction());
    actions.register(SiteActions.readFormAction());
    actions.register(SiteActions.fillFormAction());
    actions.register(SiteActions.saveAction());
    actions.register(SiteActions.icsAction());
  }

  /**
   * The calculator, as a read. It does not touch the page's form.
   *
   * :return: The action definition.
   */
  static calculateAction() {
    return {
      ...StayTools.calculateDates(),
      effect: "read",
      execute: StayTools.runCalculator,
    };
  }

  /**
   * The rules and sources, as a read.
   *
   * :return: The action definition.
   */
  static rulesAction() {
    return {
      ...StayTools.rulesAndSources(),
      effect: "read",
      execute: StayTools.runRules,
    };
  }

  /**
   * Read the page's form, saved dates and calendar file.
   *
   * :return: The action definition.
   */
  static readFormAction() {
    return {
      name: "read_calculator_form",
      description: "Read the dates the visitor typed in this page's calculator form, today's date in Thailand, whether dates are saved in this browser, and whether a calendar file is ready. Call it when the visitor refers to the dates on the page, then pass them to website_calculate_dates in your next reply. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readForm,
    };
  }

  /**
   * Return the page's state.
   *
   * :return: The page state as plain data.
   */
  static readForm() {
    return App.page.getState();
  }

  /**
   * Put dates in the page's calculator form.
   *
   * :return: The action definition.
   */
  static fillFormAction() {
    return {
      name: "fill_calculator_form",
      description: "Call it only when the visitor asks to put dates in the page's calculator (or to see them on the page). Sets the fields given, keeps the others, and the page shows the results. Returns the form and each section's headline, or ok false with a reason and the form unchanged. Saves nothing.",
      effect: "write",
      inputSchema: StayTools.calculatorSchema(),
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
   * Save the form's dates in this browser.
   *
   * :return: The action definition.
   */
  static saveAction() {
    return {
      name: "save_dates_locally",
      description: "Call it only when the visitor asks to save their dates. Saves the dates now in the page's calculator form in this browser's local storage only; nothing is sent anywhere. If they gave new dates, call website_fill_calculator_form before it (it may come first in the same reply). They delete them with Forget saved dates on the page.",
      effect: "write",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.save,
    };
  }

  /**
   * Save through the page's own method.
   *
   * :return: The page's receipt.
   */
  static save() {
    return App.page.saveDates();
  }

  /**
   * Build the calendar file of reminders.
   *
   * :return: The action definition.
   */
  static icsAction() {
    return {
      name: "make_ics_reminders",
      description: "Call it only when the visitor asks for calendar reminders. Builds an .ics file of reminders from the dates in the page's calculator form and shows its download link on the page; the visitor clicks it. If they gave new dates, call website_fill_calculator_form before it. Returns the reminders, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.makeIcs,
    };
  }

  /**
   * Build the file through the page's own method.
   *
   * :return: The page's receipt.
   */
  static makeIcs() {
    return App.page.makeIcs();
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
