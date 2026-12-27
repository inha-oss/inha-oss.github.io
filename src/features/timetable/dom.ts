export function get<T extends HTMLElement = HTMLElement>(selector: string, parent: ParentNode = document): T {
  return parent.querySelector<T>(selector)!;
}
export const input = (selector: string, parent?: ParentNode) => get<HTMLInputElement>(selector, parent);
export const button = (selector: string, parent?: ParentNode) => get<HTMLButtonElement>(selector, parent);
export const select = (selector: string, parent?: ParentNode) => get<HTMLSelectElement>(selector, parent);
export function clone(selector: string) {
  return get<HTMLTemplateElement>(selector).content.firstElementChild!.cloneNode(true) as HTMLElement;
}
export function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
