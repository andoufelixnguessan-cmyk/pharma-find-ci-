/* PHARMA FIND CI — aucun établissement ni horaire fictif n'est affiché. */
const CONFIG = { supabaseUrl: "", supabaseAnonKey: "", mapCenter: [7.54, -5.55], mapZoom: 6 };
const $ = (selector) => document.querySelector(selector);
const status = $("#location-status");
const results = $("#results");
let userPosition = null;
let map = null;
let markers = [];
$("#year").textContent = new Date().getFullYear();
if (window.L) {
  map = L.map("map").setView(CONFIG.mapCenter, CONFIG.mapZoom);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
} else {
  $("#map").textContent = "La carte n'a pas pu être chargée.";
}
function showEmpty(message) {
  $("#result-count").textContent = "0 résultat";
  results.replaceChildren();
  const card = document.createElement("article");
  card.className = "empty-card";
  const icon = document.createElement("div"); icon.className = "empty-icon"; icon.textContent = "⌖";
  const title = document.createElement("h3"); title.textContent = "Aucun résultat pour le moment";
  const description = document.createElement("p"); description.textContent = message;
  card.append(icon, title, description); results.append(card);
}
function clearMarkers() {
  markers.forEach(marker => map && map.removeLayer(marker));
  markers = [];
}
async function searchPharmacies({ place, kind, position }) {
  showEmpty("La recherche sera disponible dès la connexion de l’annuaire.");
  clearMarkers();
  status.textContent = place || position ? "Recherche en préparation." : "Saisissez une ville ou partagez votre position.";
}
$("#search-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  await searchPharmacies({ place: $("#place").value.trim(), kind: $("#kind").value, position: userPosition });
});
$("#locate").addEventListener("click", () => {
  if (!navigator.geolocation) { status.textContent = "Géolocalisation indisponible sur cet appareil."; return; }
  status.textContent = "Localisation en cours…";
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    userPosition = { lat: coords.latitude, lng: coords.longitude };
    if (map) {
      map.setView([coords.latitude, coords.longitude], 13);
      L.circleMarker([coords.latitude, coords.longitude], { radius: 8, color: "#2457d6", fillColor: "#19b7a5", fillOpacity: .8 }).addTo(map).bindPopup("Votre position").openPopup();
    }
    status.textContent = "Position détectée.";
    await searchPharmacies({ place: $("#place").value.trim(), kind: $("#kind").value, position: userPosition });
  }, (error) => {
    const messages = {1:"Autorisation refusée. Saisissez votre quartier.",2:"Position indisponible. Réessayez.",3:"La localisation a expiré. Réessayez."};
    status.textContent = messages[error.code] || "Impossible d'obtenir votre position.";
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
});
function isDutyCurrent(startDate, endDate, now = new Date()) {
  if (!startDate || !endDate) return false;
  const start = new Date(startDate), end = new Date(endDate);
  return !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= now && end >= now;
}
