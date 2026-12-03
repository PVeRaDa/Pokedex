const API_BASE = "https://pokeapi.co/api/v2";
const MAX_RANDOM_POKEMON = 1025;

const TYPE_COLORS = {
  normal: "#a8a77a",
  fire: "#ee8130",
  water: "#6390f0",
  electric: "#f7d02c",
  grass: "#7ac74c",
  ice: "#96d9d6",
  fighting: "#c22e28",
  poison: "#a33ea1",
  ground: "#e2bf65",
  flying: "#a98ff3",
  psychic: "#f95587",
  bug: "#a6b91a",
  rock: "#b6a136",
  ghost: "#735797",
  dragon: "#6f35fc",
  dark: "#705746",
  steel: "#b7b7ce",
  fairy: "#d685ad",
};

const TYPE_NAMES_ES = {
  normal: "Normal",
  fire: "Fuego",
  water: "Agua",
  electric: "Eléctrico",
  grass: "Planta",
  ice: "Hielo",
  fighting: "Lucha",
  poison: "Veneno",
  ground: "Tierra",
  flying: "Volador",
  psychic: "Psíquico",
  bug: "Bicho",
  rock: "Roca",
  ghost: "Fantasma",
  dragon: "Dragón",
  dark: "Siniestro",
  steel: "Acero",
  fairy: "Hada",
};

const STAT_NAMES_ES = {
  hp: "PS",
  attack: "Ataque",
  defense: "Defensa",
  "special-attack": "At. Especial",
  "special-defense": "Def. Especial",
  speed: "Velocidad",
};

const elements = {
  form: document.getElementById("search-form"),
  input: document.getElementById("search-input"),
  randomBtn: document.getElementById("random-btn"),
  status: document.getElementById("status-message"),
  card: document.getElementById("pokemon-card"),
  prevBtn: document.getElementById("prev-btn"),
  nextBtn: document.getElementById("next-btn"),
  number: document.getElementById("pokemon-number"),
  image: document.getElementById("pokemon-image"),
  shinyBtn: document.getElementById("shiny-btn"),
  name: document.getElementById("pokemon-name"),
  genus: document.getElementById("pokemon-genus"),
  types: document.getElementById("pokemon-types"),
  description: document.getElementById("pokemon-description"),
  height: document.getElementById("pokemon-height"),
  weight: document.getElementById("pokemon-weight"),
  abilities: document.getElementById("pokemon-abilities"),
  stats: document.getElementById("pokemon-stats"),
  statsTotal: document.getElementById("stats-total"),
};

let currentPokemon = null;
let isShiny = false;

function showStatus(message, isError = false) {
  elements.status.textContent = message;
  elements.status.classList.toggle("error", isError);
  elements.status.classList.remove("hidden");
}

function hideStatus() {
  elements.status.classList.add("hidden");
}

function getPreferredEntry(entries, langOrder = ["es", "en"]) {
  for (const lang of langOrder) {
    const found = entries.find((item) => item.language?.name === lang);
    if (found) return found;
  }
  return entries[0] ?? null;
}

function getArtworkUrl(pokemon, shiny) {
  const artwork = pokemon.sprites?.other?.["official-artwork"];
  if (shiny) {
    return (
      artwork?.front_shiny ||
      pokemon.sprites?.front_shiny ||
      artwork?.front_default ||
      pokemon.sprites?.front_default ||
      ""
    );
  }
  return artwork?.front_default || pokemon.sprites?.front_default || "";
}

function updateImage() {
  if (!currentPokemon) return;
  elements.image.src = getArtworkUrl(currentPokemon, isShiny);
  elements.image.alt = `${currentPokemon.name}${isShiny ? " (Shiny)" : ""}`;
  elements.shinyBtn.classList.toggle("active", isShiny);
}

function renderPokemon(pokemon, species) {
  currentPokemon = pokemon;
  isShiny = false;

  elements.number.textContent = `#${String(pokemon.id).padStart(3, "0")}`;
  elements.name.textContent = pokemon.name.replace(/-/g, " ");
  elements.prevBtn.disabled = pokemon.id <= 1;

  const genusEntry = species ? getPreferredEntry(species.genera || []) : null;
  elements.genus.textContent = genusEntry?.genus || "";

  const flavorEntry = species
    ? getPreferredEntry(species.flavor_text_entries || [])
    : null;
  elements.description.textContent = flavorEntry
    ? flavorEntry.flavor_text.replace(/[\n\f\r]+/g, " ")
    : "Sin descripción disponible.";

  elements.types.innerHTML = "";
  for (const { type } of pokemon.types) {
    const badge = document.createElement("span");
    badge.className = "type-badge";
    badge.textContent = TYPE_NAMES_ES[type.name] || type.name;
    badge.style.backgroundColor = TYPE_COLORS[type.name] || "#64748b";
    elements.types.appendChild(badge);
  }

  elements.height.textContent = `${(pokemon.height / 10).toFixed(1)} m`;
  elements.weight.textContent = `${(pokemon.weight / 10).toFixed(1)} kg`;
  elements.abilities.textContent = pokemon.abilities
    .map((item) => item.ability.name.replace(/-/g, " "))
    .join(", ");

  elements.stats.innerHTML = "";
  let total = 0;
  for (const statItem of pokemon.stats) {
    total += statItem.base_stat;
    const pct = Math.min(100, Math.round((statItem.base_stat / 180) * 100));

    const li = document.createElement("li");
    li.className = "stat-row";

    const label = document.createElement("span");
    label.className = "stat-name";
    label.textContent = STAT_NAMES_ES[statItem.stat.name] || statItem.stat.name;

    const val = document.createElement("span");
    val.className = "stat-val";
    val.textContent = statItem.base_stat;

    const barBg = document.createElement("div");
    barBg.className = "stat-bar-bg";

    const barFill = document.createElement("div");
    barFill.className = "stat-bar-fill";
    barFill.style.width = `${pct}%`;

    barBg.appendChild(barFill);
    li.append(label, val, barBg);
    elements.stats.appendChild(li);
  }

  elements.statsTotal.textContent = `Total: ${total}`;
  updateImage();
  elements.card.classList.remove("hidden");
}

async function fetchPokemon(query) {
  const cleanQuery = String(query).trim().toLowerCase();
  if (!cleanQuery) {
    showStatus("Escribí un nombre o número de Pokémon.", true);
    return;
  }

  showStatus(`Buscando "${cleanQuery}"...`);

  try {
    const response = await fetch(`${API_BASE}/pokemon/${encodeURIComponent(cleanQuery)}`);
    if (!response.ok) {
      throw new Error(
        response.status === 404
          ? `No se encontró ningún Pokémon para "${query}".`
          : `Error al consultar la PokéAPI (HTTP ${response.status}).`
      );
    }

    const pokemon = await response.json();

    let species = null;
    if (pokemon.species?.url) {
      try {
        const speciesRes = await fetch(pokemon.species.url);
        if (speciesRes.ok) {
          species = await speciesRes.json();
        }
      } catch {
        species = null;
      }
    }

    hideStatus();
    renderPokemon(pokemon, species);
  } catch (err) {
    elements.card.classList.add("hidden");
    showStatus(err.message || "No se pudo conectar con la PokéAPI.", true);
  }
}

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  fetchPokemon(elements.input.value);
});

elements.randomBtn.addEventListener("click", () => {
  const randomId = Math.floor(Math.random() * MAX_RANDOM_POKEMON) + 1;
  elements.input.value = String(randomId);
  fetchPokemon(randomId);
});

elements.prevBtn.addEventListener("click", () => {
  if (currentPokemon && currentPokemon.id > 1) {
    const prevId = currentPokemon.id - 1;
    elements.input.value = String(prevId);
    fetchPokemon(prevId);
  }
});

elements.nextBtn.addEventListener("click", () => {
  if (currentPokemon) {
    const nextId = currentPokemon.id + 1;
    elements.input.value = String(nextId);
    fetchPokemon(nextId);
  }
});

elements.shinyBtn.addEventListener("click", () => {
  isShiny = !isShiny;
  updateImage();
});

document.querySelectorAll(".chip[data-pokemon]").forEach((chip) => {
  chip.addEventListener("click", () => {
    const id = chip.dataset.pokemon;
    elements.input.value = chip.textContent;
    fetchPokemon(id);
  });
});

fetchPokemon(25);
