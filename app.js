/* PHARMA FIND CI : aucune pharmacie ni garde fictive n'est embarquée.
   Les données seront chargées depuis une source vérifiée / Supabase. */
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
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
} else { $("#map").textContent = "La carte n'a pas pu être chargée. Vérifiez votre connexion internet."; }
function showEmpty(message) {
  $("#result-count").textContent = "0 résultat";
  results.innerHTML = "";
  const card = document.createElement("article"); card.className = "empty-card";
  const icon = document.createElement("div"); icon.className = "empty-icon"; icon.textContent = "⌖";
  const title = document.createElement("h3"); title.textContent = "Aucun résultat vérifié pour le moment";
  const description = document.createElement("p"); description.textContent = message;
  card.append(icon, title, description); results.append(card);
}
function clearMarkers() { markers.forEach(marker => map && map.removeLayer(marker)); markers = []; }
async function searchPharmacies({ place, kind, position }) {
  showEmpty("La base de pharmacies vérifiées n'est pas encore connectée. Aucun établissement ne sera inventé.");
  clearMarkers();
  status.textContent = place ? "Recherche prête : les données vérifiées seront affichées après connexion de l'annuaire." : position ? "Position obtenue. En attente de la base de pharmacies vérifiées." : "Saisissez une ville ou utilisez votre position.";
}
$("#search-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  await searchPharmacies({ place: $("#place").value.trim(), kind: $("#kind").value, position: userPosition });
});
$("#locate").addEventListener("click", () => {
  if (!navigator.geolocation) { status.textContent = "La géolocalisation n'est pas prise en charge par ce navigateur."; return; }
  status.textContent = "Localisation en cours…";
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    userPosition = { lat: coords.latitude, lng: coords.longitude };
    if (map) { map.setView([coords.latitude, coords.longitude], 13); L.circleMarker([coords.latitude, coords.longitude], { radius: 8, color: "#087f5b", fillColor: "#087f5b", fillOpacity: .7 }).addTo(map).bindPopup("Votre position").openPopup(); }
    status.textContent = "Votre position a été obtenue. En attente des données vérifiées.";
    await searchPharmacies({ place: $("#place").value.trim(), kind: $("#kind").value, position: userPosition });
  }, (error) => {
    const messages = {1:"Autorisation refusée. Vous pouvez saisir votre commune manuellement.",2:"Position indisponible. Réessayez ou saisissez votre commune.",3:"La demande de localisation a expiré. Réessayez."};
    status.textContent = messages[error.code] || "Impossible d'obtenir votre position.";
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
});
function isDutyCurrent(startDate, endDate, now = new Date()) {
  if (!startDate || !endDate) return false;
  const start = new Date(startDate), end = new Date(endDate);
  return !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= now && end >= now;
}