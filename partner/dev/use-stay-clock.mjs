// Point Baan Suan's network at the deployed Stay Clock or at a local copy.
//
// Usage, from the repository root:
//   node partner/dev/use-stay-clock.mjs local      # http://127.0.0.1:8080/stay_clock
//   node partner/dev/use-stay-clock.mjs deployed   # https://saranpol.github.io/stay-clock-th/stay_clock
// Then rebuild the network with the agentify-website skill's build_network.mjs.
//
// The partner tool's name comes from the URL's whole path (stay_clock locally,
// stay_clock_th_stay_clock when deployed), so the instructions name it too. This script
// changes the URL in "tools" and "link_labels" and the tool name in the instructions.
// allowed_peers already lists both origins.
import { readFile, writeFile } from "node:fs/promises";

/**
 * Switches the partner URL in baan_suan_guesthouse.hocon.
 */
class UseStayClock {
  /**
   * Each target's network URL and the tool name the runtime gives it.
   */
  static TARGETS = {
    local: {
      url: "http://127.0.0.1:8080/stay_clock",
      tool: "stay_clock",
    },
    deployed: {
      url: "https://saranpol.github.io/stay-clock-th/stay_clock",
      tool: "stay_clock_th_stay_clock",
    },
  };

  /**
   * The network file this script changes.
   */
  static HOCON = new URL("../baan_suan_guesthouse.hocon", import.meta.url);

  /**
   * Rewrite the file for one target.
   *
   * :param name: "local" or "deployed".
   * :return: The exit code.
   */
  static async main(name) {
    const target = UseStayClock.TARGETS[name];
    if (!target) {
      console.error("Usage: node partner/dev/use-stay-clock.mjs local|deployed");
      return 2;
    }
    let text = await readFile(UseStayClock.HOCON, "utf8");
    for (const other of Object.values(UseStayClock.TARGETS)) {
      text = text.replaceAll(`"${other.url}"`, `"${target.url}"`);
      text = text.replaceAll(`ask ${other.tool}.`, `ask ${target.tool}.`);
    }
    await writeFile(UseStayClock.HOCON, text);
    console.log(`Baan Suan now calls ${target.url} (tool ${target.tool}). Rebuild the network:`);
    console.log("  node <agentic-web>/skills/agentify-website/scripts/build_network.mjs partner/baan_suan_guesthouse.hocon --manifest partner/agent-manifest.json");
    return 0;
  }
}

process.exitCode = await UseStayClock.main(process.argv[2]);
