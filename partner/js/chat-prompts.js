// Suggested questions for the desk assistant. A button puts its question in the chat box
// and never sends it: the chat needs the visitor's own AI key, and they press Send.

/**
 * Connects the suggested-question buttons to the runtime's chat box.
 */
export class ChatPrompts {
  /**
   * Each button's id and the question it puts in the chat box.
   */
  static PROMPTS = {
    "prompt-tm30": "A foreign guest checks in today at 14:00. What must I file and by when?",
    "prompt-record": "Record a check-in: a Thai guest arrived today at 10:15 in the Teak Room.",
    "prompt-rooms": "Which room sleeps four, and which one is step-free?",
  };

  /**
   * Connect the buttons.
   *
   * :param doc: The page's document.
   */
  static start(doc) {
    for (const id of Object.keys(ChatPrompts.PROMPTS)) {
      doc.getElementById(id).addEventListener("click", ChatPrompts.use.bind(null, doc, id));
    }
  }

  /**
   * Put one question in the chat box and focus it, without sending it.
   *
   * :param doc: The page's document.
   * :param id: The button's id.
   * :return: True when the question went into the chat box.
   */
  static use(doc, id) {
    const status = doc.getElementById("prompt-status");
    let input = null;
    try {
      input = doc.querySelector("#ns-input");
    } catch (error) {
      input = null;
    }
    if (!input) {
      status.textContent = "The chat has not loaded, so the question could not go into it. The check-in form above still works.";
      return false;
    }
    input.value = ChatPrompts.PROMPTS[id];
    // The runtime listens for typing, for example to size the box.
    if (typeof Event === "function" && typeof input.dispatchEvent === "function") {
      input.dispatchEvent(new Event("input", {bubbles: true}));
    }
    input.focus();
    status.textContent = "The question is in the chat box. Press Send once your AI key is set.";
    return true;
  }
}
