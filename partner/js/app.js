import { ChatPrompts } from "./chat-prompts.js";
import { DeskPage } from "./desk-page.js";

/**
 * Starts Baan Suan's desk page. index.html loads this module.
 *
 * App.page is the running page. The assistant's actions and its confirmation dialog use
 * it too, so they share the page's form and desk log.
 */
export class App {
  /** The running desk page, set when this module loads. */
  static page = null;

  /**
   * Find the browser's local storage, if the page may use it.
   *
   * :return: The storage, or null.
   */
  static storage() {
    try {
      return globalThis.localStorage || null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Create the desk page.
   *
   * :param doc: The page's document.
   * :return: The running page.
   */
  static start(doc) {
    return new DeskPage(doc, App.storage()).start();
  }
}

App.page = App.start(document);
ChatPrompts.start(document);
