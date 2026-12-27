const root = document.documentElement;
const theme = document.querySelector<HTMLElement>('#theme')!;
const systemTheme = matchMedia('(prefers-color-scheme: dark)');

function applyTheme(dark: boolean) {
  root.toggleAttribute('data-dark', dark);
  theme.setAttribute('aria-pressed', String(dark));
  theme.querySelector('use')!.setAttribute('href', dark ? '#sun' : '#moon');
}

function followSystem() {
  applyTheme(systemTheme.matches);
}

followSystem();
systemTheme.addEventListener('change', followSystem);
theme.addEventListener('click', () => {
  systemTheme.removeEventListener('change', followSystem);
  applyTheme(!root.hasAttribute('data-dark'));
});
theme.hidden = false;

const menu = document.querySelector<HTMLElement>('#menu')!;
const links = document.querySelector<HTMLElement>('#links')!;
const narrow = matchMedia('(max-width: 760px)');

function toggleMenu(open: boolean) {
  menu.setAttribute('aria-expanded', String(open));
  links.hidden = narrow.matches && !open;
}

function updateLayout() {
  const onButton = document.activeElement === menu;
  const inMenu = links.contains(document.activeElement);
  menu.hidden = !narrow.matches;
  toggleMenu(false);
  if (narrow.matches && inMenu) menu.focus();
  if (!narrow.matches && onButton) (links.querySelector<HTMLElement>('[aria-current]') ?? links.querySelector('a')!).focus();
}

const pendingMenu = document.activeElement?.classList.contains('menu-link');
const openedEarly = narrow.matches && links.matches(':target');
root.classList.add('enhanced');
if (openedEarly) {
  menu.hidden = false;
  toggleMenu(true);
} else {
  updateLayout();
}
if (pendingMenu && narrow.matches) menu.focus();
narrow.addEventListener('change', updateLayout);
menu.addEventListener('click', () => toggleMenu(links.hidden));
menu.addEventListener('keydown', event => {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  toggleMenu(true);
  links.querySelector<HTMLElement>(event.key === 'ArrowDown' ? 'a:first-child' : 'a:last-child')!.focus();
});
links.addEventListener('keydown', event => {
  if (!narrow.matches || (event.key !== 'Home' && event.key !== 'End')) return;
  event.preventDefault();
  links.querySelector<HTMLElement>(event.key === 'Home' ? 'a:first-child' : 'a:last-child')!.focus();
});
links.addEventListener('click', event => {
  if (event.target instanceof Element && event.target.closest('a')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && narrow.matches && !links.hidden) {
    toggleMenu(false);
    menu.focus();
  }
});
function dismissOutside(event: Event) {
  if (links.hidden || !narrow.matches || !(event.target instanceof Node)) return;
  if (!menu.contains(event.target) && !links.contains(event.target)) toggleMenu(false);
}
document.addEventListener('focusin', dismissOutside);
document.addEventListener('click', dismissOutside);
