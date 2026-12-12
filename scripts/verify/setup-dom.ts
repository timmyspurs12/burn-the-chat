// Browser-less DOM setup for component-level regression checks.
// Imported FIRST by intake-issue.tsx so the globals exist before react-dom loads.
import { JSDOM } from "jsdom";

export const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "https://localhost/",
  pretendToBeVisual: true,
});

const g = globalThis as unknown as Record<string, unknown>;
const define = (key: string, value: unknown) => {
  Object.defineProperty(g, key, { value, configurable: true, writable: true });
};

define("window", dom.window);
define("document", dom.window.document);
define("navigator", dom.window.navigator);
define("localStorage", dom.window.localStorage);
define("HTMLElement", dom.window.HTMLElement);
define("HTMLInputElement", dom.window.HTMLInputElement);
define("HTMLSelectElement", dom.window.HTMLSelectElement);
define("HTMLTextAreaElement", dom.window.HTMLTextAreaElement);
define("Element", dom.window.Element);
define("Node", dom.window.Node);
define("Event", dom.window.Event);
define("MouseEvent", dom.window.MouseEvent);
define("KeyboardEvent", dom.window.KeyboardEvent);
define("CustomEvent", dom.window.CustomEvent);
define("getComputedStyle", dom.window.getComputedStyle.bind(dom.window));
define("requestAnimationFrame", (cb: () => void) => setTimeout(cb, 0));
define("cancelAnimationFrame", (id: number) => clearTimeout(id));
