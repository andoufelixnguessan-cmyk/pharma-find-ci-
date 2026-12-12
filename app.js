/* PHARMA FIND CI — annuaire connecté à Supabase */
const CONFIG = {
  supabaseUrl: "https://oydmfedmawqfsnijjnnz.supabase.co",
  supabaseKey: "sb_publishable_amJBPBkXLz3puKuBI_WbwQ_VuDeIdEB",
  mapCenter: [7.54, -5.55],
  mapZoom: 6
};
const $ = (selector) => document.querySelector(selector);
const status = $("#location-status");
const results = $("#results");
let userPosition = null;
let map = null;
let markers = [];
const supabase = window.supabase?.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);
$("#year").textContent = new Date().getFullYear();
if (!supabase) {
  status.textContent = "Connexion à l’annuaire impossible : le service de données ne s’est pas chargé. Actualisez la page.";
  console.error("Supabase JS SDK indisponible ou non chargé.");
}

/* Suggestions de villes et communes pendant la saisie */
const placeInput = $("#place");
const suggestionBox = $("#city-suggestions");
const cityList = $("#city-list");
let cityOptions = [];
let activeSuggestion = -1;
const normalizePlace = value => String(value || "").toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const fallbackCities = ["Abengourou","Abobo","Aboisso","Adiaké","Adjamé","Adzopé","Agboville","Agnibilékrou","Alépé","Anyama","Attécoubé","Bingerville","Bondoukou","Bonoua","Bouaflé","Bouaké","Brofodoumé","Cocody","Dabou","Daloa","Danané","Divo","Duékoué","Gagnoa","Grand-Bassam","Guiglo","Issia","Katiola","Korhogo","Koumassi","Man","Marcory","Odienné","Oumé","Plateau","Port-Bouët","San-Pédro","Sinfra","Songon","Soubré","Tiassalé","Treichville","Yamoussoukro","Yopougon"];
function populateCityChoices() {
  if (cityList) {
    cityList.replaceChildren();
    cityOptions.forEach(option => {
      const item = document.createElement("option");
      item.value = option.value;
      item.label = option.label;
      cityList.append(item);
    });
  }
}
async function loadCityOptions() {
  if (!placeInput) return;
  let loaded = [];
  if (supabase) {
    const { data, error } = await supabase
      .from("cities")
      .select("name,commune,region")
      .order("name", { ascending: true })
      .limit(500);
    if (!error && Array.isArray(data)) {
      loaded = data.map(city => {
        const value = String(city.commune || city.name || "").trim();
        const cityName = String(city.name || "").trim();
        if (!value) return null;
        return {
          value,
          label: cityName && normalizePlace(cityName) !== normalizePlace(value) ? value + " — " + cityName : value,
          detail: city.region || "Côte d’Ivoire"
        };
      }).filter(Boolean);
    } else {
      console.warn("Suggestions Supabase indisponibles; utilisation de la liste locale.", error);
    }
  }
  if (!loaded.length) loaded = fallbackCities.map(value => ({value,label:value,detail:"Côte d’Ivoire"}));
  const unique = new Map();
  loaded.forEach(option => {
    const key = normalizePlace(option.value);
    if (key && !unique.has(key)) unique.set(key, option);
  });
  cityOptions = [...unique.values()].sort((a,b) => a.value.localeCompare(b.value,"fr"));
  populateCityChoices();
  if (placeInput.value.trim()) showCitySuggestions();
}
function hideCitySuggestions() {
  if (!suggestionBox) return;
  suggestionBox.hidden = true;
  suggestionBox.replaceChildren();
  activeSuggestion = -1;
}
function chooseCity(option) {
  placeInput.value = option.value;
  hideCitySuggestions();
  searchPharmacies({place:option.value,kind:$("#kind").value,position:userPosition});
}
function showCitySuggestions() {
  if (!suggestionBox || !placeInput) return;
  const term = normalizePlace(placeInput.value);
  if (!term) { hideCitySuggestions(); return; }
  const matches = cityOptions.filter(option =>
    normalizePlace(option.value).includes(term) || normalizePlace(option.label).includes(term)
  ).slice(0,8);
  suggestionBox.replaceChildren();
  activeSuggestion = -1;
  if (!matches.length) { suggestionBox.hidden = true; return; }
  matches.forEach((option,index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "city-suggestion";
    button.setAttribute("role","option");
    button.setAttribute("aria-selected","false");
    const name = document.createElement("span");
    name.className = "city-suggestion-name";
    name.textContent = option.label;
    const detail = document.createElement("span");
    detail.className = "city-suggestion-detail";
    detail.textContent = option.detail || "Côte d’Ivoire";
    button.append(name,detail);
    button.addEventListener("pointerdown",event => event.preventDefault());
    button.addEventListener("click",() => chooseCity(option));
    suggestionBox.append(button);
  });
  suggestionBox.hidden = false;
}
if (placeInput) {
  placeInput.setAttribute("aria-autocomplete","list");
  placeInput.setAttribute("aria-controls","city-suggestions");
  placeInput.addEventListener("input",showCitySuggestions);
  placeInput.addEventListener("focus",showCitySuggestions);
  placeInput.addEventListener("keydown",event => {
    const options = [...(suggestionBox?.querySelectorAll(".city-suggestion") || [])];
    if (!options.length || suggestionBox.hidden) {
      if (event.key === "Enter") hideCitySuggestions();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      activeSuggestion = (activeSuggestion + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
      options.forEach((option,index) => option.setAttribute("aria-selected",index===activeSuggestion ? "true" : "false"));
    } else if (event.key === "Enter" && activeSuggestion >= 0) {
      event.preventDefault();
      options[activeSuggestion].click();
    } else if (event.key === "Escape") hideCitySuggestions();
  });
  document.addEventListener("click",event => {
    if (!event.target.closest(".autocomplete-wrap")) hideCitySuggestions();
  });
  loadCityOptions().catch(error => {
    console.error("Chargement des villes impossible",error);
    cityOptions = fallbackCities.map(value => ({value,label:value,detail:"Côte d’Ivoire"}));
    populateCityChoices();
  });
}

if (window.L) {
  map = L.map("map").setView(CONFIG.mapCenter, CONFIG.mapZoom);
  const tiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    crossOrigin: true
  }).addTo(map);
  tiles.on("tileerror", () => {
    const hint = document.querySelector("#map-status");
    if (hint) hint.textContent = "Le fond de carte ne se charge pas. Vérifiez votre connexion internet.";
  });
  const refreshMapSize = () => { if (map) map.invalidateSize({pan:false}); };
  window.addEventListener("load", () => setTimeout(refreshMapSize, 250));
  window.addEventListener("resize", refreshMapSize);
  if ("IntersectionObserver" in window) {
    const mapObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) refreshMapSize();
    }, {threshold:0.1});
    mapObserver.observe(document.querySelector("#map"));
  }
} else {
  const mapContainer = $("#map");
  mapContainer.replaceChildren();
  const fallbackMap = document.createElement("iframe");
  fallbackMap.title = "Carte de la Côte d’Ivoire";
  fallbackMap.loading = "lazy";
  fallbackMap.src = "https://www.openstreetmap.org/export/embed.html?bbox=-8.7%2C4.3%2C-2.4%2C10.8&layer=mapnik";
  fallbackMap.style.cssText = "width:100%;height:100%;min-height:285px;border:0;border-radius:13px";
  mapContainer.append(fallbackMap);
  const hint = document.querySelector("#map-status");
  if (hint) hint.textContent = "Carte simplifiée affichée. Les repères des pharmacies nécessitent le chargement du module cartographique.";
}

function showEmpty(message, title = "Aucun résultat pour le moment") {
  $("#result-count").textContent = "0 résultat";
  results.replaceChildren();
  const card = document.createElement("article");
  card.className = "empty-card";
  const icon = document.createElement("div"); icon.className = "empty-icon"; icon.textContent = "⌖";
  const heading = document.createElement("h3"); heading.textContent = title;
  const description = document.createElement("p"); description.textContent = message;
  card.append(icon, heading, description); results.append(card);
}
function clearMarkers() {
  markers.forEach(marker => map && map.removeLayer(marker));
  markers = [];
}
function distanceKm(a, b) {
  const rad = n => n * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const x = Math.sin(dLat/2)**2 + Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
}
function addText(parent, tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = value || "";
  parent.append(node);
  return node;
}
function renderPharmacy(pharmacy, duty) {
  const card = document.createElement("article");
  card.className = "pharmacy-card";
  addText(card, "h3", "", pharmacy.name);
  const city = pharmacy.cities?.name || "";
  const area = [pharmacy.neighborhood, pharmacy.address, city].filter(Boolean).join(" · ");
  addText(card, "p", "pharmacy-address", area || "Adresse non renseignée");
  const approximatePosition = /coordonnées approximatives/i.test(pharmacy.notes || "");
  if (approximatePosition) addText(card, "p", "coordinate-note", "Position indicative — à confirmer sur place.");

  if (pharmacy.verification_status !== "verified") {
    const badge = addText(card, "span", "verification-badge", "Informations à vérifier");
    badge.setAttribute("aria-label", "Pharmacie non encore vérifiée par PHARMA FIND CI");
    addText(card, "p", "verification-note", "Cette fiche est publiée à titre informatif. Son existence et ses coordonnées n'ont pas encore été confirmées auprès du registre officiel AIRP.");
  } else {
    const badge = addText(card, "span", "verified-badge", "Pharmacie vérifiée");
    badge.setAttribute("aria-label", "Pharmacie vérifiée");
  }
  if (duty) {
    const badge = addText(card, "span", "duty-badge", "De garde actuellement");
    badge.setAttribute("aria-label", "Pharmacie de garde actuellement");
  }
  if (pharmacy.phone) {
    const link = document.createElement("a");
    link.href = "tel:" + pharmacy.phone.replace(/[^+\d]/g, "");
    link.textContent = "Appeler " + pharmacy.phone;
    link.className = "phone-link";
    card.append(link);
  }
  if (Number.isFinite(pharmacy.latitude) && Number.isFinite(pharmacy.longitude)) {
    const link = document.createElement("button");
    link.type = "button"; link.className = "text-button"; link.textContent = "Voir sur la carte";
    link.addEventListener("click", () => {
      map?.setView([pharmacy.latitude, pharmacy.longitude], 15);
      document.querySelector("#carte").scrollIntoView({behavior:"smooth"});
    });
    card.append(link);
  }
  results.append(card);
}
async function searchPharmacies({ place = "", kind = "all", position = null } = {}) {
  if (!supabase) {
    showEmpty("La connexion à la base de données n'a pas pu être établie. Vérifiez votre connexion Internet puis actualisez la page.", "Annuaire momentanément indisponible");
    status.textContent = "Connexion à l’annuaire impossible.";
    return;
  }
  status.textContent = "Recherche en cours…";
  clearMarkers();
  const mapStatusBeforeSearch = document.querySelector("#map-status");
  if (mapStatusBeforeSearch) mapStatusBeforeSearch.textContent = "Chargement des pharmacies…";
  const { data: pharmacies, error } = await supabase
    .from("pharmacies")
    .select("id,name,address,neighborhood,phone,latitude,longitude,notes,verification_status,city_id")
    .eq("is_active", true)
    .neq("verification_status", "rejected")
    .limit(2000);
  if (error) {
    console.error("Erreur Supabase lors du chargement des pharmacies :", error);
    showEmpty("Le serveur n'a pas répondu correctement (" + (error.message || error.code || "erreur inconnue") + "). Réessayez dans quelques instants.", "Impossible de charger les pharmacies");
    status.textContent = "Erreur de connexion à l’annuaire.";
    const mapStatus = document.querySelector("#map-status");
    if (mapStatus) mapStatus.textContent = "La carte ne peut pas afficher les pharmacies tant que l’annuaire ne répond pas.";
    return;
  }
  // Resolve city records separately to keep commune filtering reliable.
  const { data: cities, error: citiesError } = await supabase
    .from("cities")
    .select("id,name,commune,department,region")
    .limit(1000);
  if (citiesError) console.warn("City lookup unavailable; pharmacy records will still display.", citiesError);
  const cityById = new Map((cities || []).map(city => [city.id, city]));
  const enrichedPharmacies = (pharmacies || []).map(pharmacy => ({ ...pharmacy, cities: cityById.get(pharmacy.city_id) || null }));
  const now = new Date();
  const ids = enrichedPharmacies.map(p => p.id);
  let schedules = [];
  if (ids.length) {
    const { data, error: scheduleError } = await supabase
      .from("duty_schedules")
      .select("id,pharmacy_id,starts_at,ends_at,status")
      .in("pharmacy_id", ids)
      .eq("status", "published")
      .lte("starts_at", now.toISOString())
      .gte("ends_at", now.toISOString());
    if (!scheduleError) schedules = data || [];
    else console.warn("Planning de garde indisponible", scheduleError);
  }
  const dutyById = new Map(schedules.map(s => [s.pharmacy_id, s]));
  const normalizeText = value => String(value || "").toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const term = normalizeText(place);
  let matches = enrichedPharmacies.filter(p => {
    const c = p.cities || {};
    const haystack = normalizeText([p.name,p.address,p.neighborhood,c.name,c.commune,c.department,c.region]
      .filter(Boolean).join(" "));
    const locationMatch = !term || haystack.includes(term);
    const onDuty = dutyById.has(p.id);
    const typeMatch = kind === "guard" ? onDuty : kind === "regular" ? !onDuty : true;
    return locationMatch && typeMatch;
  });
  if (position) {
    matches = matches.map(p => ({
      ...p,
      distance: Number.isFinite(p.latitude) && Number.isFinite(p.longitude)
        ? distanceKm(position,{lat:p.latitude,lng:p.longitude}) : Infinity
    })).sort((a,b) => a.distance-b.distance);
  } else {
    matches.sort((a,b) => (a.name || "").localeCompare(b.name || "", "fr"));
  }
  results.replaceChildren();
  $("#result-count").textContent = matches.length + (matches.length > 1 ? " résultats" : " résultat");
  if (!matches.length) {
    const searchedPlace = place.trim();
    showEmpty(searchedPlace
      ? "Aucune fiche pharmacie n’est encore enregistrée pour « " + searchedPlace + " ». Essayez une autre commune ou revenez plus tard : l’annuaire est en cours de constitution."
      : "Aucune pharmacie ne correspond aux filtres sélectionnés. Essayez une autre recherche.");
    status.textContent = searchedPlace ? "Aucune pharmacie enregistrée pour " + searchedPlace + "." : "Recherche terminée.";
    const mapStatus = document.querySelector("#map-status");
    if (mapStatus) mapStatus.textContent = "Aucun repère à afficher pour cette recherche. Les coordonnées GPS des pharmacies ne sont pas encore renseignées.";
    return;
  }
  matches.forEach(p => {
    const duty = dutyById.get(p.id);
    renderPharmacy(p, duty);
    if (map && Number.isFinite(p.latitude) && Number.isFinite(p.longitude)) {
      const marker = L.marker([p.latitude,p.longitude]).addTo(map)
        .bindPopup("<strong>" + escapeHtml(p.name) + "</strong><br>" + escapeHtml([p.neighborhood,p.cities?.name].filter(Boolean).join(", ")) + (/coordonnées approximatives/i.test(p.notes || "") ? "<br><small>Position indicative — à confirmer</small>" : ""));
      markers.push(marker);
    }
  });
  const located = matches.filter(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
  if (located.length && map) {
    const bounds = L.latLngBounds(located.map(p => [p.latitude,p.longitude]));
    map.fitBounds(bounds, {padding:[24,24],maxZoom:14});
  }
  const pending = matches.filter(p => p.verification_status !== "verified").length;
  status.textContent = matches.length + " pharmacie(s) trouvée(s)" + (pending ? " · " + pending + " fiche(s) en attente de vérification." : ".");
  const mapStatus = document.querySelector("#map-status");
  if (mapStatus) mapStatus.textContent = located.length
    ? located.length + " pharmacie(s) positionnée(s) sur la carte."
    : "Les pharmacies trouvées n’ont pas encore de coordonnées GPS précises. La carte reste consultable, mais aucun repère ne peut être placé pour le moment.";
}
function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
$("#search-form").addEventListener("submit", async event => {
  event.preventDefault();
  hideCitySuggestions();
  await searchPharmacies({place:$("#place").value,kind:$("#kind").value,position:userPosition});
});
$("#locate").addEventListener("click", () => {
  if (!navigator.geolocation) { status.textContent = "Géolocalisation indisponible sur cet appareil."; return; }
  status.textContent = "Localisation en cours…";
  navigator.geolocation.getCurrentPosition(async ({coords}) => {
    userPosition = {lat:coords.latitude,lng:coords.longitude};
    if (map) {
      map.setView([coords.latitude,coords.longitude],13);
      L.circleMarker([coords.latitude,coords.longitude],{radius:8,color:"#07823f",fillColor:"#43b96b",fillOpacity:.8})
        .addTo(map).bindPopup("Votre position").openPopup();
    }
    await searchPharmacies({place:$("#place").value,kind:$("#kind").value,position:userPosition});
  }, error => {
    const messages = {1:"Autorisation refusée. Saisissez votre quartier.",2:"Position indisponible. Réessayez.",3:"La localisation a expiré. Réessayez."};
    status.textContent = messages[error.code] || "Impossible d'obtenir votre position.";
  }, {enableHighAccuracy:true,timeout:12000,maximumAge:60000});
});
searchPharmacies().catch(error => {
  console.error("Erreur inattendue pendant la recherche :", error);
  showEmpty("Une erreur technique a interrompu la recherche. Actualisez la page et réessayez.", "Recherche interrompue");
  status.textContent = "Erreur technique pendant la recherche.";
});
