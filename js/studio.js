"use strict";

const select = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const menu = select("#drawer");
const modal = select("#detail");
const body = select("#modal-body");

function element(tag, content, className) {
  const node = document.createElement(tag);
  node.textContent = content;
  if (className) node.className = className;
  return node;
}

select("#menu").addEventListener("click", () => menu.showModal());
all("#drawer a").forEach(link => link.addEventListener("click", () => menu.close()));
window.matchMedia("(min-width: 961px)").addEventListener("change", event => {
  if (event.matches && menu.open) menu.close();
});
all("dialog").forEach(dialog => {
  select(".close", dialog).addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});

function title(text) {
  const heading = element("h2", text);
  heading.id = "modal-title";
  return heading;
}

function openInfo(key) {
  const [name, description, photo, group] = catalogo[key];
  body.replaceChildren(element("small", group), title(name));
  if (photo) {
    const image = new Image();
    const base = "assets/foto/" + photo;
    image.srcset = [
      base + "-small.webp 600w",
      base + "-tablet.webp 960w",
      base + ".webp " + (photo === "hydra-lips" ? "1104w" : "1448w")
    ].join(", ");
    image.sizes = "(max-width: 640px) 85vw, 540px";
    image.src = base + ".png";
    image.alt = name;
    body.append(image);
  }
  const action = element("button", photo ? "Richiedi una consulenza" : "Richiedi il programma", "btn");
  const arrow = element("span", "", "arrow-icon");
  arrow.setAttribute("aria-hidden", "true");
  action.append(arrow);
  action.disabled = true;
  body.append(element("p", description), action);
  modal.showModal();
}
all("[data-info]").forEach(button => {
  button.addEventListener("click", () => openInfo(button.dataset.info));
});

function archiveFilter(label, values) {
  const control = element("select", "");
  control.setAttribute("aria-label", label);
  control.add(new Option(label, ""));
  Array.from(new Set(values)).sort().forEach(value => control.add(new Option(value)));
  return control;
}

function openArchive(initialYear) {
  const year = archiveFilter("Tutti gli anni", percorso.map(row => row[0]));
  const topic = archiveFilter("Tutti gli argomenti", percorso.map(row => row[1]));
  const list = element("ul", "");
  list.setAttribute("aria-live", "polite");
  year.value = initialYear;
  function refresh() {
    list.replaceChildren();
    for (const [date, subject, school, course] of percorso) {
      if ((year.value && year.value !== date) || (topic.value && topic.value !== subject)) continue;
      list.append(element("li", date + " · " + school + " — " + course));
    }
    if (!list.children.length) list.append(element("li", "Nessuna tappa per questa selezione."));
  }
  year.addEventListener("change", refresh);
  topic.addEventListener("change", refresh);
  refresh();
  body.replaceChildren(
    element("small", "Roberta Renda"),
    title("Il percorso"),
    element("p", "Ogni competenza nasce da un percorso. Qui trovi i corsi, gli approfondimenti e gli attestati che raccontano la mia formazione nel tempo."),
    year, topic, list
  );
  modal.showModal();
}
all("[data-archive]").forEach(button => {
  button.addEventListener("click", () => openArchive(button.dataset.archive));
});

const rail = select(".rail");
const cards = all(".card", rail);
const dots = select(".dots");
const count = cards.length;
let step = 0;
let active = 0;
let pending = null;
let settleTimer = 0;

function copyCards() {
  const group = document.createDocumentFragment();
  for (const card of cards) {
    const copy = card.cloneNode(true);
    copy.tabIndex = -1;
    copy.addEventListener("click", () => openInfo(copy.dataset.info));
    group.append(copy);
  }
  return group;
}

rail.prepend(copyCards());
rail.append(copyCards());

function wrap(index) {
  return ((index % count) + count) % count;
}

function highlight() {
  active = wrap(Math.round(rail.scrollLeft / step));
  Array.from(dots.children).forEach((button, index) => {
    button.setAttribute("aria-current", String(index === active));
  });
}

function settle() {
  clearTimeout(settleTimer);
  const position = Math.round(rail.scrollLeft / step);
  const middle = count + wrap(position);
  if (middle !== position) {
    rail.scrollTo({left: middle * step, behavior: "instant"});
  }
  pending = null;
  highlight();
}

function advance(distance) {
  const current = pending ?? Math.round(rail.scrollLeft / step);
  let target = current + distance;
  if (target < 0 || target * step > rail.scrollWidth - rail.clientWidth + 1) {
    const middle = count + wrap(current);
    rail.scrollTo({left: middle * step, behavior: "instant"});
    target = middle + distance;
  }
  pending = target;
  rail.scrollTo({left: target * step, behavior: motion.matches ? "instant" : "smooth"});
}

cards.forEach((card, index) => {
  const button = element("button", "");
  button.setAttribute("aria-label", catalogo[card.dataset.info][0]);
  button.addEventListener("click", () => {
    const forward = wrap(index - wrap(pending ?? active));
    advance(forward > count / 2 ? forward - count : forward);
  });
  dots.append(button);
});

function measure() {
  step = cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left;
  pending = null;
  rail.scrollTo({left: (count + active) * step, behavior: "instant"});
  highlight();
}

rail.addEventListener("scroll", () => {
  highlight();
  clearTimeout(settleTimer);
  settleTimer = setTimeout(settle, 160);
}, {passive: true});

rail.addEventListener("pointerdown", () => { pending = null; });
select(".prev").addEventListener("click", () => advance(-1));
select(".next").addEventListener("click", () => advance(1));
new ResizeObserver(measure).observe(rail);
measure();

const compare = select(".compare");
const range = select("#range");
function split(value) {
  range.value = value;
  compare.style.setProperty("--split", range.value + "%");
  compare.dataset.endpoint = range.value === "100" ? "before" : range.value === "0" ? "after" : "";
  range.setAttribute("aria-valuetext", range.value + "% dell’immagine prima");
}
function point(event) {
  const box = compare.getBoundingClientRect();
  split(Math.round(100 * (event.clientX - box.left) / box.width));
}
range.addEventListener("input", () => split(range.value));
compare.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  compare.setPointerCapture(event.pointerId);
  range.focus({preventScroll: true});
  point(event);
});
compare.addEventListener("pointermove", event => {
  if (compare.hasPointerCapture(event.pointerId)) point(event);
});
all("[data-split]").forEach(button => {
  button.addEventListener("click", () => split(button.dataset.split));
});
split(range.defaultValue);

const categories = ["sopracciglia-pmu", "labbra-pmu", "laminazione-ciglia"];
all("[data-category]").forEach((button, index, buttons) => {
  button.addEventListener("click", () => {
    const service = catalogo[categories[index]];
    buttons.forEach(tab => tab.setAttribute("aria-pressed", String(tab === button)));
    select("#case").hidden = index !== 0;
    select("#empty").hidden = index === 0;
    select("#empty p").textContent = "Il confronto " + button.textContent.trim().toLowerCase() + " sarà disponibile con una coppia di immagini dedicata.";
    select("#case-name").textContent = service[0];
    select("#case-copy").textContent = service[1];
    split(range.defaultValue);
  });
});

if (!motion.matches && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(entry => {
      entry.target.classList.add("entered");
      observer.unobserve(entry.target);
    });
  }, {threshold: 0.16});
  all("section h2, .portrait, .timeline > button, .work-photo, .studio-copy > p").forEach(node => observer.observe(node));
}
