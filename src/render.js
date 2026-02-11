import { createDom, updateDom } from "./utils";

/**
 * Engine State Management
 */
const state = {
  nextWork: null,
  activeRoot: null,
  currentRoot: null,
  removals: [],
  hookContext: null,
};

export function render(ui, target) {
  state.activeRoot = {
    node: target,
    config: { children: [ui] },
    prev: state.currentRoot,
  };
  state.removals = [];
  state.nextWork = state.activeRoot;
}

/**
 * Background Scheduler
 */
function engineLoop(deadline) {
  let isDeadlineNear = false;

  while (state.nextWork && !isDeadlineNear) {
    state.nextWork = processUnit(state.nextWork);
    isDeadlineNear = deadline.timeRemaining() < 1;
  }

  if (!state.nextWork && state.activeRoot) {
    commitChanges();
  }

  requestIdleCallback(engineLoop);
}

function commitChanges() {
  state.removals.forEach(applyUpdate);
  applyUpdate(state.activeRoot.child);
  state.currentRoot = state.activeRoot;
  state.activeRoot = null;
}

function applyUpdate(unit) {
  if (!unit) return;

  let parentUnit = unit.parent;
  while (!parentUnit.node) parentUnit = parentUnit.parent;
  const parentNode = parentUnit.node;

  const { status, node, prev, config } = unit;

  if (status === "CREATE" && node) {
    parentNode.appendChild(node);
  } else if (status === "UPDATE" && node) {
    updateDom(node, prev.config, config);
  } else if (status === "DELETE") {
    removeNode(unit);
    return;
  }

  applyUpdate(unit.child);
  applyUpdate(unit.sibling);
}

function removeNode(unit) {
  if (unit.node) {
    unit.node.remove();
  } else {
    removeNode(unit.child);
  }
}

function processUnit(unit) {
  const isFunctional = unit.type instanceof Function;

  if (isFunctional) {
    state.hookContext = unit;
    state.hookContext.hook = undefined;
    diffChildren(unit, [unit.type(unit.config)]);
  } else {
    if (!unit.node)
      unit.node = createDom({ type: unit.type, props: unit.config });
    diffChildren(unit, unit.config.children);
  }

  if (unit.child) return unit.child;
  let cursor = unit;
  while (cursor) {
    if (cursor.sibling) return cursor.sibling;
    cursor = cursor.parent;
  }
  return null;
}

export function useState(initial) {
  const oldHook = state.hookContext?.prev?.hook;
  const hook = {
    val: oldHook ? oldHook.val : initial,
  };

  hook.val = oldHook?.action?.(hook.val) ?? hook.val;

  const update = (task) => {
    state.activeRoot = {
      node: state.currentRoot.node,
      config: state.currentRoot.config,
      prev: state.currentRoot,
    };
    state.nextWork = state.activeRoot;
    state.removals = [];
    hook.action = task;
  };

  state.hookContext.hook = hook;
  return [hook.val, update];
}

function diffChildren(parentUnit, elements) {
  let i = 0;
  let oldUnit = parentUnit.prev?.child;
  let lastSibling = null;

  while (i < elements.length || oldUnit) {
    const element = elements[i];
    let newUnit = null;

    const isMatch = oldUnit && element && element.type === oldUnit.type;

    if (isMatch) {
      newUnit = {
        type: oldUnit.type,
        config: element.props,
        node: oldUnit.node,
        parent: parentUnit,
        prev: oldUnit,
        status: "UPDATE",
      };
    } else {
      if (element) {
        newUnit = {
          type: element.type,
          config: element.props,
          node: null,
          parent: parentUnit,
          prev: null,
          status: "CREATE",
        };
      }
      if (oldUnit) {
        oldUnit.status = "DELETE";
        state.removals.push(oldUnit);
      }
    }

    if (oldUnit) oldUnit = oldUnit.sibling;

    if (i === 0) {
      parentUnit.child = newUnit;
    } else if (newUnit) {
      lastSibling.sibling = newUnit;
    }

    lastSibling = newUnit;
    i++;
  }
}

requestIdleCallback(engineLoop);
