(() => {
  let theme;
  try {
    theme = localStorage.getItem('delicias-theme');
  } catch {
    // The current tab can still use the theme when browser storage is unavailable.
  }
  document.documentElement.dataset.theme = ['light', 'dark'].includes(theme)
    ? theme
    : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
})();
