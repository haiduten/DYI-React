export function createElement(type, props, ...children) {
  return {
    type,
    props: {
      ...props,
      children: children.map((x) =>
        typeof x === "object" ? x : createTextElement(x),
      ),
    },
  };
}

function createTextElement(val) {
  return {
    type: "TEXT_ELEMENT",
    props: {
      nodeValue: val,
      children: [],
    },
  };
}
