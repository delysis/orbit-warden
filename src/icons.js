const icons = __APP_ICONS__;
export const icon = (name) => icons[name] || '';
export function hydrate(container = document) {
  for (const e of container.querySelectorAll('i[data-icon]')) e.outerHTML = icon(e.dataset.icon);
}
