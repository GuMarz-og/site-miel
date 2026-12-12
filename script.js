const BOUTIQUE = {
  name: "Les Butineuses du Val de Loire",
  address: "47°17'34.1\"N 0°01'23.1\"E",
  hours: "Mer & Ven 14h–19h • Sam 9h30–18h",
  coords: [47.292806, 0.023083],
};

const MARCHES = [
  {
    id: "marche-noel-allonnes",
    date: "2026-12-19",
    startTime: "15:00",
    endTime: "19:00",
    title: "Marché de Noël d'Allonnes",
    place: "Allonnes (49650)",
    type: "evenement",
    typeLabel: "Événement",
    description: "Miels toutes fleurs en pots de 250 g et 500 g.",
  },
];

const MONTHS_SHORT = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

const DAYS_LONG = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];

function formatDateParts(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const d = new Date(year, month - 1, day);
  return {
    dayNum: String(day).padStart(2, "0"),
    monthShort: MONTHS_SHORT[month - 1],
    weekday: DAYS_LONG[d.getDay()],
    year,
  };
}

function toIcsTimestamp(isoDate, timeStr) {
  const cleanDate = isoDate.replaceAll("-", "");
  const cleanTime = timeStr.replace(":", "") + "00";
  return `${cleanDate}T${cleanTime}`;
}

function downloadIcs(market) {
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Les Butineuses du Val de Loire//Agenda Marches//FR",
    "BEGIN:VEVENT",
    `UID:${market.id}@lesbutineusesduvaldeloire.fr`,
    `DTSTART:${toIcsTimestamp(market.date, market.startTime)}`,
    `DTEND:${toIcsTimestamp(market.date, market.endTime)}`,
    `SUMMARY:${market.title} - Les Butineuses du Val de Loire`,
    `LOCATION:${market.place}`,
    `DESCRIPTION:${market.description}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${market.id}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function renderMarkets(filter) {
  const listEl = document.getElementById("agenda-list");
  const countEl = document.getElementById("agenda-count");
  if (!listEl || !countEl) return;

  const filtered =
    filter === "all" ? MARCHES : MARCHES.filter((m) => m.type === filter);

  countEl.textContent = `${filtered.length} marché${filtered.length > 1 ? "s" : ""} à venir`;
  listEl.innerHTML = "";

  filtered.forEach((market) => {
    const { dayNum, monthShort, weekday, year } = formatDateParts(market.date);
    const card = document.createElement("article");
    card.className = "market-card";
    card.innerHTML = `
      <div class="market-date" aria-label="${weekday} ${dayNum} ${monthShort} ${year}">
        <span class="day">${dayNum}</span>
        <span class="month">${monthShort} ${year}</span>
      </div>
      <div class="market-info">
        <h3>
          ${market.title}
          <span class="badge badge-${market.type}">${market.typeLabel}</span>
        </h3>
        <p class="market-meta">${weekday} • ${market.startTime.replace(":", "h")} – ${market.endTime.replace(":", "h")} • ${market.place}</p>
        <p class="market-desc">${market.description}</p>
      </div>
      <div class="market-actions">
        <button type="button" class="btn btn-secondary ics-btn">Ajouter (.ics)</button>
        <button type="button" class="ics-help-btn" aria-expanded="false" aria-label="Information sur l'export calendrier">?</button>
        <div class="ics-tooltip" role="tooltip" hidden>
          Enregistrez ce marché dans votre agenda Google, Apple ou Outlook grâce au fichier .ics.
        </div>
      </div>
    `;

    card.querySelector(".ics-btn").addEventListener("click", () => downloadIcs(market));

    const helpBtn = card.querySelector(".ics-help-btn");
    const tooltip = card.querySelector(".ics-tooltip");
    helpBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      const willOpen = tooltip.hasAttribute("hidden");
      closeAllTooltips();
      if (willOpen) {
        tooltip.removeAttribute("hidden");
        helpBtn.setAttribute("aria-expanded", "true");
      }
    });

    listEl.appendChild(card);
  });
}

function closeAllTooltips() {
  document.querySelectorAll(".ics-tooltip").forEach((tip) => {
    tip.setAttribute("hidden", "");
  });
  document.querySelectorAll(".ics-help-btn").forEach((btn) => {
    btn.setAttribute("aria-expanded", "false");
  });
}

function initAgenda() {
  const buttons = document.querySelectorAll(".filter-btn");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      buttons.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      renderMarkets(btn.dataset.filter || "all");
    });
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".market-actions")) {
      closeAllTooltips();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeAllTooltips();
    }
  });

  renderMarkets("all");
}

function initMap() {
  const mapEl = document.getElementById("boutique-map");
  const statusEl = document.getElementById("map-status");
  if (!mapEl) return;

  if (typeof window.L === "undefined") {
    mapEl.innerHTML = `
      <div style="padding: 2rem; text-align: center; color: #4d3114;">
        <p><strong>${BOUTIQUE.name}</strong></p>
        <p>${BOUTIQUE.address}</p>
        <p>La carte interactive nécessite une connexion internet pour charger les tuiles OpenStreetMap.</p>
      </div>
    `;
    if (statusEl) {
      statusEl.textContent = "Carte hors ligne : utilisez le bouton « Ouvrir l'itinéraire » pour lancer votre GPS.";
    }
    return;
  }

  const map = window.L.map(mapEl, { scrollWheelZoom: false }).setView(BOUTIQUE.coords, 14);

  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);

  const honeyIcon = window.L.divIcon({
    className: "custom-honey-pin",
    html: `<div style="width:36px;height:36px;border-radius:50%;background:#fffaf0;border:2.5px solid #4d3114;box-shadow:0 3px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;"><img src="assets/logo-abeille.png" alt="" style="width:24px;height:24px;object-fit:contain;" /></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${BOUTIQUE.coords[0]},${BOUTIQUE.coords[1]}`;
  const marker = window.L.marker(BOUTIQUE.coords, { icon: honeyIcon }).addTo(map);
  marker
    .bindPopup(
      `<strong>${BOUTIQUE.name}</strong><br>${BOUTIQUE.address}<br><small>${BOUTIQUE.hours}</small><br><a href="${googleMapsUrl}" target="_blank" rel="noopener noreferrer">Itinéraire Google Maps</a>`
    )
    .openPopup();
}

function initNavigation() {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("main-nav");
  if (!toggle || !nav) return;

  const closeMenu = () => {
    toggle.setAttribute("aria-expanded", "false");
    nav.classList.remove("is-open");
  };

  toggle.addEventListener("click", () => {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    nav.classList.toggle("is-open", !expanded);
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("click", (event) => {
    if (!nav.classList.contains("is-open")) return;
    if (!nav.contains(event.target) && !toggle.contains(event.target)) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("is-open")) {
      closeMenu();
      toggle.focus();
    }
  });
}

function initContactForm() {
  const form = document.getElementById("contact-form");
  const feedback = document.getElementById("form-feedback");
  if (!form || !feedback) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const message = form.message.value.trim();

    if (!name || !email || !message) {
      feedback.textContent = "Merci de remplir tous les champs avant d'envoyer votre message.";
      feedback.className = "form-feedback is-error";
      return;
    }

    feedback.textContent = `Merci ${name} ! Votre message a bien été enregistré (démonstration statique).`;
    feedback.className = "form-feedback is-success";
    form.reset();
  });
}

function initProductCards() {
  const mobileQuery = window.matchMedia("(max-width: 720px)");
  const cards = document.querySelectorAll(".product-card");

  cards.forEach((card) => {
    const toggleBtn = card.querySelector(".product-toggle");
    if (!toggleBtn) return;

    const toggleCard = () => {
      const expanded = card.classList.toggle("is-expanded");
      toggleBtn.setAttribute("aria-expanded", String(expanded));
      toggleBtn.textContent = expanded ? "Masquer" : "Voir la description";
    };

    card.addEventListener("click", (event) => {
      if (!mobileQuery.matches) return;
      if (event.target.closest("a")) return;
      toggleCard();
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initNavigation();
  initProductCards();
  initAgenda();
  initMap();
  initContactForm();
});
