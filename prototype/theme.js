// Run in the head so the first paint and native controls use the chosen theme.
const theme = (() => {
  const key = 'housing-demo.theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  let preference;
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'light' || saved === 'dark') preference = saved;
  } catch { /* File previews can disallow browser storage. */ }

  function isDark() {
    return preference ? preference === 'dark' : system.matches;
  }
  function apply() {
    const dark = isDark();
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const toggle = document.querySelector('[data-act="theme"]');
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(dark));
      toggle.title = dark ? 'Switch to light mode' : 'Switch to night mode';
    }
  }
  function toggle() {
    preference = isDark() ? 'light' : 'dark';
    apply();
    try {
      localStorage.setItem(key, preference);
    } catch { /* Keep the selection for this tab. */ }
  }
  apply();
  system.addEventListener('change', () => { if (!preference) apply(); });
  return {apply, toggle};
})();

// Change the type scale in place so the current screen and its inputs survive.
const textSize = (() => {
  const key = 'housing-demo.text-size';
  const sizes = [100, 125, 150, 175, 200];
  let index = 0;
  try {
    index = Math.max(0, sizes.indexOf(Number(localStorage.getItem(key))));
  } catch { /* A browser may block storage for a local file. */ }

  function apply() {
    const percent = String(sizes[index]);
    document.documentElement.dataset.textSize = percent;
    const menu = document.getElementById('text-size');
    if (!menu) return;
    menu.querySelector('output').value = percent + '%';
    menu.querySelector('[data-act="size:smaller"]').disabled = index === 0;
    menu.querySelector('[data-act="size:larger"]').disabled = index === sizes.length - 1;
    menu.querySelector('[data-act="size:reset"]').disabled = index === 0;
  }
  function change(action) {
    const next = action === 'reset' ? 0 : index + (action === 'larger' ? 1 : -1);
    if (next < 0 || next >= sizes.length) return;
    index = next;
    apply();
    try {
      localStorage.setItem(key, String(sizes[index]));
    } catch { /* Still allow adjustments within this tab. */ }
  }
  apply();
  return {apply, change};
})();
