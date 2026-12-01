/**
 * A stand-in for window.localStorage, so page code that saves data can run under Node.
 */
export class StubStorage {
  /**
   * Create an empty storage.
   */
  constructor() {
    this.items = new Map();
    // Set to true to make setItem throw, as a full or private browser storage does.
    this.failWrites = false;
  }

  /**
   * Read one item.
   *
   * :param key: The key.
   * :return: The stored text, or null.
   */
  getItem(key) {
    return this.items.has(key) ? this.items.get(key) : null;
  }

  /**
   * Store one item.
   *
   * :param key: The key.
   * :param value: The value, stored as text.
   * :raises Error: When failWrites is true.
   */
  setItem(key, value) {
    if (this.failWrites) {
      throw new Error("QuotaExceededError");
    }
    this.items.set(key, String(value));
  }

  /**
   * Delete one item.
   *
   * :param key: The key.
   */
  removeItem(key) {
    this.items.delete(key);
  }
}
