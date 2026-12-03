export const API_BASE = "https://pokeapi.co/api/v2";
export const MAX_RANDOM_POKEMON = 1025;

export const QUICK_PICKS = [
  { id: 1, name: "Bulbasaur" },
  { id: 4, name: "Charmander" },
  { id: 7, name: "Squirtle" },
  { id: 25, name: "Pikachu" },
  { id: 94, name: "Gengar" },
  { id: 133, name: "Eevee" },
  { id: 150, name: "Mewtwo" },
];

export const TYPE_STYLES = {
  normal: { label: "Normal", hex: "#a8a77a" },
  fire: { label: "Fuego", hex: "#ee8130" },
  water: { label: "Agua", hex: "#6390f0" },
  electric: { label: "Eléctrico", hex: "#f7d02c" },
  grass: { label: "Planta", hex: "#7ac74c" },
  ice: { label: "Hielo", hex: "#96d9d6" },
  fighting: { label: "Lucha", hex: "#c22e28" },
  poison: { label: "Veneno", hex: "#a33ea1" },
  ground: { label: "Tierra", hex: "#e2bf65" },
  flying: { label: "Volador", hex: "#a98ff3" },
  psychic: { label: "Psíquico", hex: "#f95587" },
  bug: { label: "Bicho", hex: "#a6b91a" },
  rock: { label: "Roca", hex: "#b6a136" },
  ghost: { label: "Fantasma", hex: "#735797" },
  dragon: { label: "Dragón", hex: "#6f35fc" },
  dark: { label: "Siniestro", hex: "#705746" },
  steel: { label: "Acero", hex: "#b7b7ce" },
  fairy: { label: "Hada", hex: "#d685ad" },
};

export const STAT_NAMES_ES = {
  hp: "PS",
  attack: "Ataque",
  defense: "Defensa",
  "special-attack": "At. Especial",
  "special-defense": "Def. Especial",
  speed: "Velocidad",
};
