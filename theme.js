const themeButton = document.getElementById("theme-toggle");
const storedTheme = localStorage.getItem("tabsave-site-theme");
const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
document.documentElement.dataset.theme = storedTheme || (prefersDark ? "dark" : "light");

function updateThemeControl() {
  const dark = document.documentElement.dataset.theme === "dark";
  themeButton.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  themeButton.title = dark ? "Switch to light theme" : "Switch to dark theme";
  themeButton.querySelector("span").textContent = dark ? "☀" : "☾";
}

updateThemeControl();
themeButton.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("tabsave-site-theme", next);
  updateThemeControl();
});
