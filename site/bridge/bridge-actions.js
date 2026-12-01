// The reads Stay Clock shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// runs Stay Clock's network, the bridge loads this module in a hidden frame on Stay
// Clock's origin, which has no page. Only the names in the manifest's
// "actions.agentTools" reach a partner's agents.
//
// Both reads return only public rules and a calculation on the dates in the request:
// nothing is stored, and nothing about the visitor is read. So they are shared with every
// site ("*"). Stay Clock shares no write.
import { StayTools } from "../js/stay-tools.js";

/**
 * Shares the calculator and the rules with every agent site that calls Stay Clock.
 *
 * Each action has the name, description and input of the page's own action
 * (site-actions.js), so the network's instructions fit both.
 */
class BridgeActions {
  /**
   * Every site on the web. The reads return only public rules and a calculation.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared reads.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register({
      ...StayTools.calculateDates(),
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      execute: StayTools.runCalculator,
    });
    actions.register({
      ...StayTools.rulesAndSources(),
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      execute: StayTools.runRules,
    });
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
