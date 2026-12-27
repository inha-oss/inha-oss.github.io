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
  if (!narrow.matches && onButton) links.querySelector('a')!.focus();
}

root.classList.add('enhanced');
updateLayout();
narrow.addEventListener('change', updateLayout);
menu.addEventListener('click', () => toggleMenu(links.hidden));
links.addEventListener('click', event => {
  if (event.target instanceof Element && event.target.closest('a')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && narrow.matches && !links.hidden) {
    toggleMenu(false);
    menu.focus();
  }
});
document.addEventListener('focusin', event => {
  if (event.target instanceof Element && !event.target.closest('header')) toggleMenu(false);
});
