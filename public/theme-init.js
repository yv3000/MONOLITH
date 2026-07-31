(() => {
  let theme = "system";
  try {
    const saved = JSON.parse(localStorage.getItem("monolith-settings") || "{}");
    theme = saved?.state?.theme || theme;
  } catch {
    // Invalid persisted state falls back to the OS preference.
  }
  const dark =
    theme === "dark" ||
    (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.add(dark ? "dark" : "light");
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
})();
