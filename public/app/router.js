export function createRenderer({ getRoute, setHash, beforeRender, routes }) {
  return function render() {
    beforeRender?.();
    const route = getRoute();
    const handler = routes[route];
    if (handler) return handler();
    setHash("splash");
  };
}
