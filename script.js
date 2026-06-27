const root = document.documentElement;
const header = document.querySelector(".site-header");
const toggle = document.querySelector(".theme-toggle");
const filterButtons = document.querySelectorAll(".filter-button");
const projectCards = document.querySelectorAll(".project-card");

const storedTheme = localStorage.getItem("portfolio-theme");
if (storedTheme === "dark") {
  root.classList.add("dark");
}

function updateHeader() {
  header.classList.toggle("scrolled", window.scrollY > 24);
}

toggle.addEventListener("click", () => {
  root.classList.toggle("dark");
  localStorage.setItem("portfolio-theme", root.classList.contains("dark") ? "dark" : "light");
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const filter = button.dataset.filter;

    filterButtons.forEach((item) => item.classList.remove("active"));
    button.classList.add("active");

    projectCards.forEach((card) => {
      const isVisible = filter === "all" || card.dataset.category === filter;
      card.classList.toggle("hidden", !isVisible);
    });
  });
});

updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });
