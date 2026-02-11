const TEXT = "TEXT_ELEMENT";

/**
 * Creates a real DOM node from a virtual fiber node.
 */
export function createDom(fiber) {
  const dom =
    fiber.type === TEXT
      ? document.createTextNode("")
      : document.createElement(fiber.type);

  updateDom(dom, {}, fiber.props);
  return dom;
}

/**
 * Syncs DOM properties and event listeners from a fiber's props.
 */
export function updateDom(dom, prevProps, nextProps) {
  const allKeys = new Set([
    ...Object.keys(prevProps),
    ...Object.keys(nextProps),
  ]);

  allKeys.forEach((name) => {
    if (name === "children") return;

    const prev = prevProps[name];
    const next = nextProps[name];

    // Handle Event Listeners
    if (name.startsWith("on")) {
      const eventType = name.toLowerCase().slice(2);

      if (prev && (prev !== next || !(name in nextProps))) {
        dom.removeEventListener(eventType, prev);
      }
      if (next && prev !== next) {
        dom.addEventListener(eventType, next);
      }
    }
    // Handle Regular Properties (e.g., id, className, value)
    else {
      if (prev !== next) {
        dom[name] = next ?? "";
      }
    }
  });
}
