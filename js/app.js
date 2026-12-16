// Меню є немодальним: Tab рухається звичайним порядком документа.
const toggle = document.querySelector('#menu-toggle');
const mobileNav = document.querySelector('#mobile-nav');
function closeMenu(returnFocus = false) {
  mobileNav.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
  if (returnFocus) toggle.focus();
}
toggle.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  toggle.setAttribute('aria-expanded', String(open));
  mobileNav.hidden = !open;
});
mobileNav.addEventListener('click', (event) => {
  if (event.target.closest('a')) closeMenu();
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!mobileNav.hidden) closeMenu(true);
  document.querySelectorAll('.resources-menu[open]').forEach((menu) => {
    menu.open = false;
    menu.querySelector('summary').focus();
  });
});
matchMedia('(min-width: 768px)').addEventListener('change', (event) => {
  if (event.matches) closeMenu();
});
document.addEventListener('click', (event) => {
  document.querySelectorAll('.resources-menu[open]').forEach((menu) => {
    if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
  });
});

// Демонстраційна підписка: лише локальна перевірка, мережевих запитів немає.
const newsletter = document.querySelector('#newsletter-form');
newsletter.addEventListener('submit', (event) => {
  event.preventDefault();
  const email = newsletter.elements.email;
  const valid = email.validity.valid;
  email.setAttribute('aria-invalid', String(!valid));
  document.querySelector('#newsletter-status').textContent = valid
    ? 'Формат адреси правильний. Дані не надіслано.'
    : 'Введи коректну адресу електронної пошти.';
  if (!valid) email.focus();
});
