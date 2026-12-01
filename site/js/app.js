import { StayPage } from "./stay-page.js";

/**
 * Starts the Stay Clock page. index.html loads this module.
 *
 * App.page is the running page. The assistant's actions use it too, so they share the
 * page's form, its saved dates and its calendar file.
 */
export class App {
  /** The running page, set when this module loads. */
  static page = null;

  /**
   * Create the page and show the results.
   *
   * :param doc: The page's document.
   * :param search: The page address's query, which may name calculator fields.
   * :return: The running page.
   */
  static start(doc, search) {
    return new StayPage(doc, StayPage.browserStorage()).start(search);
  }
}

App.page = App.start(document, typeof location === "undefined" ? "" : location.search);
