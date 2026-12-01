// Checks that Baan Suan's assistant calls Stay Clock as a peer network, at both sites'
// deployed addresses, in the real runtime: the consent card comes before any contact,
// Stay Clock's public files and bridge load, its agent runs the shared calculate_dates
// read on Stay Clock's own origin, the answer comes back, the visitor's key goes only to
// the router, and no private context (sly_data) reaches Stay Clock.
// Run: node --test "partner/tests/*.test.mjs"
// The sites are served from disk by a stub fetch and the router is scripted, with a fake
// key, so nothing leaves the process (tests/linking/example_web.mjs).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Engine } from "../runtime/engine.js";
import { ExampleWeb } from "./linking/example_web.mjs";
import { MockRouter } from "./linking/mock_router.mjs";

/**
 * Runs one desk-owner turn in which Baan Suan's network asks Stay Clock's network.
 */
class PeerCallTest {
  /**
   * The fake key. Only the router may get it.
   */
  static KEY = "sk-test-not-a-real-key";

  /**
   * The router the owner's settings name.
   */
  static ROUTER = "http://127.0.0.1:8791/v1";

  /**
   * Stay Clock, as deployed on GitHub Pages under its project path.
   */
  static STAY_CLOCK = {
    origin: "https://saranpol.github.io",
    base: "/stay-clock-th/",
    folder: fileURLToPath(new URL("../../site/", import.meta.url)),
  };

  /**
   * Baan Suan, as deployed on Vercel at the domain root.
   */
  static PARTNER = {
    origin: "https://baan-suan-guesthouse.vercel.app",
    base: "/",
    folder: fileURLToPath(new URL("../", import.meta.url)),
  };

  /**
   * Stay Clock's network URL, as Baan Suan's network names it.
   */
  static NETWORK_URL = "https://saranpol.github.io/stay-clock-th/stay_clock";

  /**
   * The partner tool's name: the URL's whole path (runtime/runner.js, safeName).
   */
  static TOOL = "stay_clock_th_stay_clock";

  /**
   * The owner's message.
   */
  static MESSAGE = "A foreign guest checks in today at 14:00. What must I file and by when?";

  /**
   * The request Baan Suan's agent sends Stay Clock: dates only, under 140 characters.
   */
  static REQUEST = "A foreign guest arrived at our guesthouse on 2026-12-02 at 14:00. When is the TM30 due, and who files it?";

  /**
   * Private context in the owner's turn. None of it may reach Stay Clock.
   */
  static SLY_DATA = {
    guest_passport: "AA1234567",
    http_headers: {
      "https://example.invalid/mcp": {
        Authorization: "Bearer not-a-real-token",
      },
    },
  };

  /**
   * Set up the web, the router and the served manifests.
   *
   * :param allowedPeers: Baan Suan's allowed_peers as served, or null to keep the file's.
   * :return: {web, router, manifest}.
   */
  static async setUp(allowedPeers) {
    const router = new MockRouter(PeerCallTest.KEY, PeerCallTest.REQUEST, 1, 0);
    router.aim(PeerCallTest.TOOL, null);
    router.read("website_calculate_dates", {
      addressArrivalDate: "2026-12-02",
      addressArrivalTime: "14:00",
    });
    const web = new ExampleWeb(router, new URL(PeerCallTest.ROUTER).origin, PeerCallTest.KEY);
    web.serve(PeerCallTest.STAY_CLOCK.origin, PeerCallTest.STAY_CLOCK.folder, PeerCallTest.STAY_CLOCK.base);
    web.serve(PeerCallTest.PARTNER.origin, PeerCallTest.PARTNER.folder, PeerCallTest.PARTNER.base);
    const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
    // Node cannot import the calling page's action module over HTTP. Its own tests cover it.
    delete manifest.actions;
    if (allowedPeers !== null) {
      manifest.allowed_peers = allowedPeers;
    }
    web.replace(`${PeerCallTest.PARTNER.origin}/agent-manifest.json`, manifest);
    return {
      web: web,
      router: router,
    };
  }

  /**
   * Run the owner's turn, answering every consent card the same way.
   *
   * :param setup: The setup.
   * :param decision: "allow" or "decline".
   * :return: {cards, trace, result}.
   */
  static async run(setup, decision) {
    const run = {
      cards: [],
      trace: [],
      result: null,
    };
    setup.web.setPage(PeerCallTest.PARTNER.origin);
    setup.web.install();
    try {
      const engine = new Engine({
        originUrl: `${PeerCallTest.PARTNER.origin}/`,
        byokKey: PeerCallTest.KEY,
        routerOverride: PeerCallTest.ROUTER,
        modelOverride: "",
      });
      engine.onConsent = PeerCallTest.answer.bind(null, setup, run, decision);
      run.trace = engine.trace.events;
      run.result = await engine.runTurn(PeerCallTest.MESSAGE, {slyData: PeerCallTest.SLY_DATA});
    } finally {
      setup.web.restore();
    }
    return run;
  }

  /**
   * Record a consent card, with how many requests Stay Clock had got before it, and answer.
   *
   * :param setup: The setup.
   * :param run: The run.
   * :param decision: The answer.
   * :param info: What the card shows.
   * :return: The answer.
   */
  static async answer(setup, run, decision, info) {
    run.cards.push({
      peerLabel: info.peerLabel,
      peerOrigin: info.peerOrigin,
      requestText: info.requestText,
      stayClockRequestsBefore: setup.web.requestsTo(PeerCallTest.STAY_CLOCK.origin, null).length,
    });
    return decision;
  }

  /**
   * Find the trace events of one kind and phase.
   *
   * :param trace: The trace events.
   * :param kind: The kind, such as "remote_call".
   * :param phase: "start", "end" or "note".
   * :return: The events.
   */
  static events(trace, kind, phase) {
    return trace.filter((event) => event.kind === kind && event.phase === phase);
  }

  /**
   * Allowed: one card, then Stay Clock's files and bridge at its deployed path, its
   * calculator run on its own origin, and the TM30 deadline back at the desk.
   */
  static async testAllowedCall() {
    const setup = await PeerCallTest.setUp(null);
    const run = await PeerCallTest.run(setup, "allow");
    assert.equal(run.cards.length, 1, "Expected exactly one consent card.");
    assert.deepEqual(run.cards[0], {
      peerLabel: "Stay Clock",
      peerOrigin: "saranpol.github.io",
      requestText: PeerCallTest.REQUEST,
      stayClockRequestsBefore: 0,
    });
    assert.ok(PeerCallTest.REQUEST.length < 140);
    const paths = setup.web.requestsTo(PeerCallTest.STAY_CLOCK.origin, "runtime").map((record) => record.path);
    for (const file of ["agent-manifest.json", "stay_clock.network.json", "links.json"]) {
      assert.ok(paths.includes(`/stay-clock-th/${file}`), `Stay Clock's ${file} was not fetched: ${paths.join(", ")}`);
    }
    // One bridge frame for the catalog and one for the read, both on Stay Clock's origin.
    assert.equal(setup.web.frames.length, 2);
    for (const frame of setup.web.frames) {
      assert.equal(frame.src, "https://saranpol.github.io/stay-clock-th/bridge/action-bridge.html");
      assert.equal(frame.ready, true, frame.error);
      assert.deepEqual(frame.shared, ["calculate_dates", "get_rules_and_sources"]);
    }
    assert.deepEqual(setup.web.frames[1].executed, ["calculate_dates"]);
    assert.deepEqual(setup.web.dialogs, [], "A read asked the owner something.");
    assert.deepEqual(setup.web.unexpected, []);
    // Stay Clock's agent got only the two shared reads, never the page's writes.
    const partnerChats = setup.router.partnerChats();
    assert.equal(partnerChats.length, 2);
    assert.deepEqual(partnerChats[0].websiteTools.sort(), ["website_calculate_dates", "website_get_rules_and_sources"]);
    assert.deepEqual(partnerChats[0].roles, ["system", "user"], "Stay Clock got more than the request.");
    assert.match(partnerChats[0].firstLine, /Stay Clock website/);
    const receipt = JSON.parse(partnerChats[1].lastToolResult);
    assert.equal(receipt.status, "succeeded");
    const tm30 = receipt.result.sections.tm30;
    assert.equal(tm30.dates.deadline.date, "2026-12-03");
    assert.equal(tm30.dates.deadline.time, "14:00");
    assert.equal(tm30.deadlineText, "Thu 3 Dec 2026 at 14:00 (Thailand time)");
    assert.match(tm30.responsible, /owner, landlord or hotel/);
    assert.ok(tm30.rules.some((rule) => rule.sources.some((source) => source.url.startsWith("https://duolexx.com/"))));
    assert.ok(run.result.text.startsWith("CALLER_FINAL: PARTNER_ANSWER: website_calculate_dates said status succeeded"), run.result.text);
    // Both networks ran on the desk's router and model, with the key only on the router.
    for (const chat of [...setup.router.callerChats(), ...partnerChats]) {
      assert.equal(chat.keyOk, true);
      assert.equal(chat.model, "alibaba/qwen3.8-flash");
    }
    for (const record of setup.web.requests) {
      if (record.origin !== new URL(PeerCallTest.ROUTER).origin) {
        assert.equal(record.keySent, false, `${record.url} got the key.`);
        assert.equal(record.authorization, false, `${record.url} got an Authorization header.`);
      }
    }
    // The desk's private context never reached Stay Clock.
    const calls = PeerCallTest.events(run.trace, "remote_call", "start");
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].requestPayload.sly_data, {});
    const sent = JSON.stringify(setup.router.records);
    assert.ok(!sent.includes(PeerCallTest.SLY_DATA.guest_passport));
  }

  /**
   * Declined: nothing at all reaches Stay Clock, and the desk's agent is told so.
   */
  static async testDecline() {
    const setup = await PeerCallTest.setUp(null);
    const run = await PeerCallTest.run(setup, "decline");
    assert.equal(run.cards.length, 1);
    assert.deepEqual(setup.web.requestsTo(PeerCallTest.STAY_CLOCK.origin, null), []);
    assert.deepEqual(setup.web.frames, []);
    assert.equal(setup.router.partnerChats().length, 0);
    assert.match(run.result.text, /The user declined to contact saranpol\.github\.io/);
  }

  /**
   * With Stay Clock's origin missing from allowed_peers, the call is refused after the
   * card and nothing reaches Stay Clock.
   */
  static async testPolicyRefusal() {
    const setup = await PeerCallTest.setUp(["http://127.0.0.1:8080"]);
    const run = await PeerCallTest.run(setup, "allow");
    assert.deepEqual(setup.web.requestsTo(PeerCallTest.STAY_CLOCK.origin, null), []);
    assert.equal(setup.router.partnerChats().length, 0);
    assert.match(run.result.text, /CALLER_FINAL: Error/);
  }
}

test("the desk asks Stay Clock after one card, and gets the TM30 deadline from its calculator", PeerCallTest.testAllowedCall);
test("a declined card sends nothing to Stay Clock", PeerCallTest.testDecline);
test("a peer missing from allowed_peers is refused, and nothing reaches it", PeerCallTest.testPolicyRefusal);
