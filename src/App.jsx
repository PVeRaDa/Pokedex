import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Heart,
  Loader2,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  API_BASE,
  MAX_RANDOM_POKEMON,
  QUICK_PICKS,
  STAT_NAMES_ES,
  TYPE_STYLES,
} from "./constants/pokemon";

function getPreferredEntry(entries = [], langOrder = ["es", "en"]) {
  for (const lang of langOrder) {
    const match = entries.find((item) => item.language?.name === lang);
    if (match) return match;
  }
  return entries[0] ?? null;
}

function getSpriteInfo(pokemon, { shiny, viewMode }) {
  const artwork = pokemon?.sprites?.other?.["official-artwork"];
  const showdown = pokemon?.sprites?.other?.showdown;
  const gen5Animated =
    pokemon?.sprites?.versions?.["generation-v"]?.["black-white"]?.animated;

  if (viewMode === "animated") {
    const gen5Url = shiny
      ? gen5Animated?.front_shiny || gen5Animated?.front_default
      : gen5Animated?.front_default;
    if (gen5Url) {
      return { url: gen5Url, pixelated: true };
    }

    const showdownUrl = shiny
      ? showdown?.front_shiny || showdown?.front_default
      : showdown?.front_default;
    if (showdownUrl) {
      return { url: showdownUrl, pixelated: false };
    }
  }

  if (viewMode === "pixel" || viewMode === "animated") {
    const pixelUrl = shiny
      ? pokemon?.sprites?.front_shiny ||
        artwork?.front_shiny ||
        pokemon?.sprites?.front_default
      : pokemon?.sprites?.front_default || artwork?.front_default;
    return { url: pixelUrl || "", pixelated: true };
  }

  const artUrl = shiny
    ? artwork?.front_shiny ||
      pokemon?.sprites?.front_shiny ||
      artwork?.front_default ||
      pokemon?.sprites?.front_default
    : artwork?.front_default || pokemon?.sprites?.front_default;

  return { url: artUrl || "", pixelated: false };
}

function getStatBarColor(value) {
  if (value >= 100) return "bg-emerald-400";
  if (value >= 65) return "bg-sky-400";
  if (value >= 45) return "bg-amber-400";
  return "bg-rose-400";
}

function formatName(name = "") {
  return name.replace(/-/g, " ");
}

export default function App() {
  const [query, setQuery] = useState("25");
  const [pokemon, setPokemon] = useState(null);
  const [species, setSpecies] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isShiny, setIsShiny] = useState(false);
  const [viewMode, setViewMode] = useState("pixel");
  const [isPlayingCry, setIsPlayingCry] = useState(false);
  const [activeTab, setActiveTab] = useState("info");
  const [quickPicks, setQuickPicks] = useState(() =>
    [...QUICK_PICKS].sort(() => Math.random() - 0.5).slice(0, 6)
  );
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem("pokedex_favorites");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const audioRef = useRef(null);
  const cryTimerRef = useRef(null);
  const searchInputRef = useRef(null);

  const stopCry = useCallback(() => {
    if (cryTimerRef.current) {
      clearTimeout(cryTimerRef.current);
      cryTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlayingCry(false);
  }, []);

  const playCry = useCallback(
    (targetPokemon, times = 1) => {
      const cryUrl = targetPokemon?.cries?.latest || targetPokemon?.cries?.legacy;
      if (!cryUrl || times < 1) return;

      stopCry();

      let remaining = times;
      const audio = new Audio(cryUrl);
      audio.volume = 0.18;
      audioRef.current = audio;
      setIsPlayingCry(true);

      audio.onended = () => {
        remaining -= 1;
        if (remaining > 0) {
          cryTimerRef.current = setTimeout(() => {
            if (audioRef.current !== audio) return;
            audio.currentTime = 0;
            audio.play().catch(() => stopCry());
          }, 120);
        } else {
          stopCry();
        }
      };

      audio.onerror = () => stopCry();
      audio.play().catch(() => stopCry());
    },
    [stopCry]
  );

  useEffect(() => stopCry, [stopCry]);

  useEffect(() => {
    try {
      localStorage.setItem("pokedex_favorites", JSON.stringify(favorites));
    } catch {
      // Ignorar errores de almacenamiento en entornos restringidos
    }
  }, [favorites]);

  const fetchPokemon = useCallback(async (target) => {
    const clean = String(target).trim().toLowerCase();
    if (!clean) {
      setError("Escribí un nombre o número de Pokémon para buscar.");
      return;
    }

    setLoading(true);
    setError("");
    setIsShiny(false);

    try {
      const res = await fetch(`${API_BASE}/pokemon/${encodeURIComponent(clean)}`);
      if (!res.ok) {
        throw new Error(
          res.status === 404
            ? `No encontramos «${target}» en la Pokédex. Probá con otro nombre o un número del 1 al ${MAX_RANDOM_POKEMON}.`
            : `No se pudo consultar la PokéAPI (error ${res.status}).`
        );
      }

      const data = await res.json();
      let speciesData = null;
      if (data.species?.url) {
        try {
          const spRes = await fetch(data.species.url);
          if (spRes.ok) speciesData = await spRes.json();
        } catch {
          speciesData = null;
        }
      }

      setPokemon(data);
      setSpecies(speciesData);
      setQuery(String(data.id));
      playCry(data, 1);
    } catch (err) {
      setPokemon(null);
      setSpecies(null);
      setError(err.message || "No se pudo conectar con la PokéAPI.");
    } finally {
      setLoading(false);
    }
  }, [playCry]);

  useEffect(() => {
    fetchPokemon(25);
  }, [fetchPokemon]);

  useEffect(() => {
    let cancelled = false;
    async function loadRandomSuggestions() {
      try {
        const res = await fetch(
          `${API_BASE}/pokemon?limit=${MAX_RANDOM_POKEMON}`
        );
        if (!res.ok) return;
        const data = await res.json();
        const list = data?.results || [];
        if (list.length === 0 || cancelled) return;

        const chosen = [];
        const usedIndices = new Set();
        const count = Math.min(6, list.length);
        while (chosen.length < count) {
          const idx = Math.floor(Math.random() * list.length);
          if (usedIndices.has(idx)) continue;
          usedIndices.add(idx);
          const item = list[idx];
          const idMatch = item.url?.match(/\/pokemon\/(\d+)\/?$/);
          const id = idMatch ? Number(idMatch[1]) : idx + 1;
          chosen.push({ id, name: formatName(item.name) });
        }
        if (!cancelled) {
          setQuickPicks(chosen);
        }
      } catch {
        // Mantener el fallback inicial mezclado si falla la red
      }
    }
    loadRandomSuggestions();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStep = useCallback(
    (delta) => {
      if (!pokemon) return;
      const nextId = Math.max(
        1,
        Math.min(MAX_RANDOM_POKEMON, pokemon.id + delta)
      );
      if (nextId === pokemon.id) return;
      fetchPokemon(nextId);
    },
    [pokemon, fetchPokemon]
  );

  const handleRandom = useCallback(() => {
    const id = Math.floor(Math.random() * MAX_RANDOM_POKEMON) + 1;
    fetchPokemon(id);
  }, [fetchPokemon]);

  useEffect(() => {
    function onKeyDown(e) {
      const tag = document.activeElement?.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA";

      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (isTyping) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleStep(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleStep(1);
      } else if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        handleRandom();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleStep, handleRandom]);

  function handleSubmit(e) {
    e.preventDefault();
    fetchPokemon(query);
  }

  function handlePlayCry() {
    playCry(pokemon, 1);
  }

  function toggleFavorite() {
    if (!pokemon) return;
    setFavorites((prev) => {
      const exists = prev.some((item) => item.id === pokemon.id);
      if (exists) {
        return prev.filter((item) => item.id !== pokemon.id);
      }
      return [
        ...prev,
        {
          id: pokemon.id,
          name: pokemon.name,
          sprite: pokemon.sprites?.front_default || "",
        },
      ].sort((a, b) => a.id - b.id);
    });
  }

  function removeFavorite(id) {
    setFavorites((prev) => prev.filter((item) => item.id !== id));
  }

  const isFavorite = pokemon
    ? favorites.some((item) => item.id === pokemon.id)
    : false;
  const cryAvailable = Boolean(pokemon?.cries?.latest || pokemon?.cries?.legacy);
  const primaryType = pokemon?.types?.[0]?.type?.name;
  const primaryHex = TYPE_STYLES[primaryType]?.hex || "#38bdf8";
  const spriteInfo = getSpriteInfo(pokemon, { shiny: isShiny, viewMode });

  const genus = getPreferredEntry(species?.genera)?.genus || "";
  const description =
    getPreferredEntry(species?.flavor_text_entries)?.flavor_text?.replace(
      /[\n\f\r]+/g,
      " "
    ) || "Sin descripción disponible para esta especie.";
  const totalStats =
    pokemon?.stats?.reduce((sum, item) => sum + item.base_stat, 0) || 0;

  return (
    <div className="desk-grid min-h-screen px-3 py-5 sm:px-6 sm:py-10">
      <main className="mx-auto max-w-5xl">
        {/* Carcasa principal de la Pokédex */}
        <div className="rounded-[28px] border-2 border-[#166534] bg-[#15803d] p-4 shadow-[0_24px_50px_-12px_rgba(15,23,42,0.35),inset_0_2px_0_rgba(255,255,255,0.22)] sm:p-6">
          {/* Barra superior: Lente óptica + LEDs de estado reales */}
          <header className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#14532d] pb-4">
            <div className="flex items-center gap-4">
              {/* Lente principal */}
              <div
                aria-hidden="true"
                className={`relative h-13 w-13 rounded-full border-[3.5px] border-slate-100 bg-gradient-to-br from-sky-300 via-sky-500 to-blue-700 shadow-[0_4px_12px_rgba(14,165,233,0.45)] transition-transform ${
                  loading ? "scale-95" : ""
                }`}
              >
                <span className="absolute top-2 left-2.5 h-3 w-3 rounded-full bg-white/85" />
                {loading && (
                  <span className="absolute inset-0 animate-ping rounded-full bg-sky-300/40" />
                )}
              </div>

              {/* LEDs de estado (reflejan error / cargando / listo) */}
              <div className="flex items-center gap-2" aria-label="Estado del dispositivo">
                <span
                  title="Error"
                  className={`h-3 w-3 rounded-full border border-red-950 transition ${
                    error
                      ? "bg-rose-300 shadow-[0_0_8px_rgba(253,164,175,0.9)]"
                      : "bg-red-900/70"
                  }`}
                />
                <span
                  title="Escaneando"
                  className={`h-3 w-3 rounded-full border border-amber-950 transition ${
                    loading
                      ? "bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.9)]"
                      : "bg-amber-900/60"
                  }`}
                />
                <span
                  title="Listo"
                  className={`h-3 w-3 rounded-full border border-emerald-950 transition ${
                    !loading && !error
                      ? "bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]"
                      : "bg-emerald-900/60"
                  }`}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <h1 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                Pokédex
              </h1>
              <span className="hidden rounded-full bg-black/20 px-2.5 py-0.5 text-xs font-medium text-emerald-100 sm:inline-block">
                Atajos: ← → navegar · R aleatorio · / buscar
              </span>
            </div>
          </header>

          {/* Cuerpo doble: Visor izquierdo | Bisagra | Panel de análisis derecho */}
          <div className="grid gap-5 lg:grid-cols-[1fr_20px_1.1fr] lg:items-stretch">
            {/* PANEL IZQUIERDO */}
            <section className="flex flex-col justify-between rounded-2xl border border-[#14532d] bg-[#166534] p-4 shadow-inner">
              {/* Marco claro de la pantalla */}
              <div className="rounded-2xl rounded-bl-[36px] border-2 border-slate-300 bg-[#f4f5f7] p-3.5 shadow-md sm:p-4">
                {/* Indicadores superiores del marco */}
                <div className="mb-2.5 flex h-6 items-center justify-between px-1">
                  <div className="flex gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  </div>
                  {pokemon && !loading && !error && (
                    <div className="flex items-center gap-1 rounded-md bg-slate-200/80 p-0.5 text-[11px] font-semibold text-slate-600">
                      {[
                        { id: "pixel", label: "Pixel" },
                        { id: "animated", label: "Animado" },
                        { id: "artwork", label: "Ilustración" },
                      ].map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setViewMode(mode.id)}
                          className={`cursor-pointer rounded px-2 py-0.5 transition ${
                            viewMode === mode.id
                              ? "bg-white text-slate-900 shadow-xs"
                              : "hover:text-slate-900"
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Visor OLED/LCD */}
                <div className="pokedex-scanlines relative flex h-[296px] flex-col items-center justify-between overflow-hidden rounded-xl border-[3px] border-slate-800 bg-[#101916] p-4 text-center shadow-inner">
                  {/* Halo sutil del tipo principal */}
                  {!loading && !error && pokemon && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-25 transition-colors duration-300"
                      style={{
                        background: `radial-gradient(circle at 50% 48%, ${primaryHex}, transparent 68%)`,
                      }}
                    />
                  )}

                  {loading && (
                    <div className="relative flex h-full w-full flex-col items-center justify-center gap-2.5 text-emerald-300">
                      <div className="scan-beam pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-emerald-400/20 to-transparent" />
                      <Loader2 className="h-8 w-8 animate-spin" />
                      <span className="text-xs font-medium tracking-wide text-emerald-200">
                        Buscando Pokémon...
                      </span>
                    </div>
                  )}

                  {!loading && error && (
                    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-3">
                      <p className="text-sm font-medium text-rose-300">{error}</p>
                      <button
                        type="button"
                        onClick={handleRandom}
                        className="cursor-pointer rounded-lg border border-emerald-400/40 bg-emerald-950/80 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-sky-400"
                      >
                        Probar uno aleatorio
                      </button>
                    </div>
                  )}

                  {!loading && !error && pokemon && (
                    <>
                      <div className="relative z-10 flex w-full items-center justify-between">
                        <span className="font-mono-num text-xs font-bold text-emerald-300/90">
                          #{String(pokemon.id).padStart(3, "0")}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handlePlayCry}
                            disabled={!cryAvailable}
                            title={
                              cryAvailable
                                ? "Reproducir grito"
                                : "Grito no disponible"
                            }
                            aria-label="Reproducir grito del Pokémon"
                            className={`cursor-pointer rounded-md border p-1.5 transition focus-visible:outline-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-40 ${
                              isPlayingCry
                                ? "border-sky-400 bg-sky-500/30 text-sky-200"
                                : "border-emerald-500/30 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-900"
                            }`}
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={toggleFavorite}
                            title={
                              isFavorite
                                ? "Quitar de favoritos"
                                : "Guardar en favoritos"
                            }
                            aria-label={
                              isFavorite
                                ? "Quitar de favoritos"
                                : "Guardar en favoritos"
                            }
                            className="cursor-pointer rounded-md border border-emerald-500/30 bg-emerald-950/70 p-1.5 text-emerald-200 transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-sky-400"
                          >
                            <Heart
                              className={`h-3.5 w-3.5 transition ${
                                isFavorite
                                  ? "fill-rose-400 text-rose-400"
                                  : ""
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      <div className="relative z-10 my-1 flex h-40 w-40 items-center justify-center">
                        <img
                          src={spriteInfo.url}
                          alt={`${formatName(pokemon.name)}${
                            isShiny ? " variocolor" : ""
                          }`}
                          style={
                            spriteInfo.pixelated
                              ? { imageRendering: "pixelated" }
                              : undefined
                          }
                          className={`object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.65)] ${
                            viewMode === "artwork" ? "h-40 w-40" : "h-32 w-32"
                          }`}
                        />
                      </div>

                      <div className="relative z-10 w-full">
                        <h2 className="font-display text-2xl font-bold tracking-tight text-white capitalize">
                          {formatName(pokemon.name)}
                        </h2>
                        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                          {pokemon.types.map(({ type }) => {
                            const style = TYPE_STYLES[type.name];
                            return (
                              <span
                                key={type.name}
                                className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white shadow-xs"
                                style={{
                                  backgroundColor: style?.hex || "#64748b",
                                }}
                              >
                                {style?.label || type.name}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Parte inferior del marco claro */}
                <div className="mt-3 flex items-center justify-between px-2">
                  <span
                    className={`h-3.5 w-3.5 rounded-full border border-emerald-900 transition ${
                      isShiny ? "bg-amber-400" : "bg-emerald-600"
                    }`}
                    title={isShiny ? "Modo variocolor activo" : "Color normal"}
                  />
                  <div className="flex flex-col gap-1" aria-hidden="true">
                    <span className="h-0.5 w-10 rounded bg-slate-400" />
                    <span className="h-0.5 w-10 rounded bg-slate-400" />
                    <span className="h-0.5 w-10 rounded bg-slate-400" />
                  </div>
                </div>
              </div>

              {/* Controles físicos debajo de la pantalla */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 px-1">
                <div className="flex items-center gap-3">
                  {/* Botón Aleatorio */}
                  <button
                    type="button"
                    onClick={handleRandom}
                    title="Pokémon aleatorio (tecla R)"
                    aria-label="Cargar un Pokémon aleatorio"
                    className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-2 border-slate-950 bg-slate-800 text-slate-100 shadow-md transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-sky-300 active:scale-95"
                  >
                    <Shuffle className="h-5 w-5" />
                  </button>

                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setIsShiny((prev) => !prev)}
                        aria-pressed={isShiny}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold shadow-xs transition focus-visible:outline-2 focus-visible:outline-sky-300 ${
                          isShiny
                            ? "border-amber-300 bg-amber-400 text-slate-950"
                            : "border-emerald-950 bg-emerald-900/90 text-emerald-100 hover:bg-emerald-950"
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Shiny
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab("stats")}
                        className="cursor-pointer rounded-full border border-sky-950 bg-sky-700 px-3 py-1 text-xs font-semibold text-white shadow-xs transition hover:bg-sky-600 focus-visible:outline-2 focus-visible:outline-sky-300"
                      >
                        Ver stats
                      </button>
                    </div>

                    {/* Mini visor LCD verde */}
                    <div className="font-mono-num rounded-lg border-2 border-emerald-950 bg-[#7ed69a] px-3 py-1 text-center text-sm font-bold text-emerald-950 shadow-inner">
                      {pokemon
                        ? `N.º ${String(pokemon.id).padStart(3, "0")}`
                        : "N.º ---"}
                    </div>
                  </div>
                </div>

                {/* Cruceta (D-Pad): Izq/Der ±1, Arr/Abj ±10 */}
                <div
                  className="grid grid-cols-3 gap-0.5 rounded-xl bg-emerald-900/45 p-1"
                  role="group"
                  aria-label="Navegación rápida de Pokédex"
                >
                  <div />
                  <button
                    type="button"
                    disabled={!pokemon || pokemon.id <= 1}
                    onClick={() => handleStep(-10)}
                    title="Retroceder 10"
                    aria-label="Retroceder 10 Pokémon"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-t bg-slate-800 text-slate-100 shadow transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-sky-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    disabled={!pokemon || pokemon.id <= 1}
                    onClick={() => handleStep(-1)}
                    title="Pokémon anterior (←)"
                    aria-label="Pokémon anterior"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-l bg-slate-800 text-slate-100 shadow transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-sky-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="flex h-7 w-7 items-center justify-center bg-slate-800">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
                  </div>
                  <button
                    type="button"
                    disabled={!pokemon || pokemon.id >= MAX_RANDOM_POKEMON}
                    onClick={() => handleStep(1)}
                    title="Siguiente Pokémon (→)"
                    aria-label="Siguiente Pokémon"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-r bg-slate-800 text-slate-100 shadow transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-sky-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    disabled={!pokemon || pokemon.id >= MAX_RANDOM_POKEMON}
                    onClick={() => handleStep(10)}
                    title="Avanzar 10"
                    aria-label="Avanzar 10 Pokémon"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-b bg-slate-800 text-slate-100 shadow transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-sky-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <div />
                </div>
              </div>
            </section>

            {/* BISAGRA CENTRAL */}
            <div
              aria-hidden="true"
              className="hidden flex-col justify-between rounded-full border border-[#14532d] bg-gradient-to-r from-[#14532d] via-[#22c55e] to-[#14532d] py-8 shadow-inner lg:flex"
            >
              <span className="h-4 w-full border-y border-emerald-950/60 bg-emerald-950/40" />
              <span className="h-4 w-full border-y border-emerald-950/60 bg-emerald-950/40" />
            </div>

            {/* PANEL DERECHO */}
            <section className="flex flex-col justify-between gap-3.5 rounded-2xl border border-[#14532d] bg-[#166534] p-4 shadow-inner">
              {/* Buscador */}
              <form onSubmit={handleSubmit} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Nombre o número (ej: pikachu, 25)"
                    aria-label="Buscar Pokémon por nombre o número"
                    className="w-full rounded-xl border-2 border-slate-900 bg-slate-950 py-2 pr-8 pl-9 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Limpiar búsqueda"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl border-2 border-slate-950 bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-300 active:scale-95"
                >
                  Buscar
                </button>
              </form>

              {/* Sugerencias dinámicas */}
              <div className="flex flex-wrap items-center gap-1.5">
                {quickPicks.map((item) => {
                  const active = pokemon?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => fetchPokemon(item.id)}
                      className={`cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium capitalize transition focus-visible:outline-2 focus-visible:outline-sky-300 ${
                        active
                          ? "bg-white text-slate-900 shadow-xs"
                          : "bg-emerald-950/55 text-emerald-100 hover:bg-emerald-950/80"
                      }`}
                    >
                      {item.name}
                    </button>
                  );
                })}
              </div>

              {/* Pantalla de datos y estadísticas */}
              <div className="flex min-h-[340px] flex-1 flex-col rounded-xl border-[3px] border-slate-800 bg-[#0e141b] p-4 text-slate-100 shadow-inner">
                <div className="mb-3 flex shrink-0 items-center justify-between border-b border-slate-800 pb-2.5">
                  <div className="flex gap-1.5" role="tablist">
                    {[
                      { id: "info", label: "Datos" },
                      { id: "stats", label: "Stats" },
                      {
                        id: "favorites",
                        label: `Favoritos (${favorites.length})`,
                      },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-sky-400 ${
                          activeTab === tab.id
                            ? "bg-emerald-400 text-slate-950"
                            : "bg-slate-800/90 text-slate-300 hover:bg-slate-700"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {pokemon && activeTab === "stats" && (
                    <span className="font-mono-num text-xs font-semibold text-emerald-300">
                      Total {totalStats}
                    </span>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto pr-1">
                  {activeTab === "favorites" ? (
                    favorites.length > 0 ? (
                      <ul className="space-y-2">
                        {favorites.map((fav) => (
                          <li
                            key={fav.id}
                            className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                fetchPokemon(fav.id);
                                setActiveTab("info");
                              }}
                              className="flex flex-1 cursor-pointer items-center gap-2.5 text-left hover:text-emerald-300"
                            >
                              {fav.sprite && (
                                <img
                                  src={fav.sprite}
                                  alt={fav.name}
                                  className="h-8 w-8 object-contain"
                                />
                              )}
                              <span className="font-mono-num text-xs text-slate-400">
                                #{String(fav.id).padStart(3, "0")}
                              </span>
                              <span className="text-sm font-semibold capitalize">
                                {formatName(fav.name)}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFavorite(fav.id)}
                              aria-label={`Quitar a ${fav.name} de favoritos`}
                              className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-slate-400">
                        <Heart className="h-6 w-6 text-slate-600" />
                        <p className="max-w-[240px] text-xs leading-relaxed">
                          Todavía no guardaste ningún Pokémon. Tocá el corazón
                          en la pantalla izquierda para agregarlo acá.
                        </p>
                      </div>
                    )
                  ) : !loading && !error && pokemon ? (
                    activeTab === "info" ? (
                      <div className="space-y-3 text-sm">
                        {genus && (
                          <p className="text-xs font-semibold text-emerald-300">
                            {genus}
                          </p>
                        )}
                        <p className="max-w-[65ch] text-sm leading-relaxed text-slate-200">
                          {description}
                        </p>

                        <div className="grid grid-cols-3 gap-2 pt-1">
                          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
                            <span className="block text-xs text-slate-400">
                              Altura
                            </span>
                            <strong className="font-mono-num mt-0.5 block text-sm text-white">
                              {(pokemon.height / 10).toFixed(1)} m
                            </strong>
                          </div>
                          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
                            <span className="block text-xs text-slate-400">
                              Peso
                            </span>
                            <strong className="font-mono-num mt-0.5 block text-sm text-white">
                              {(pokemon.weight / 10).toFixed(1)} kg
                            </strong>
                          </div>
                          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
                            <span className="block text-xs text-slate-400">
                              Exp. base
                            </span>
                            <strong className="font-mono-num mt-0.5 block text-sm text-white">
                              {pokemon.base_experience ?? "—"}
                            </strong>
                          </div>
                        </div>

                        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
                          <span className="mb-1.5 block text-xs text-slate-400">
                            Habilidades
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {pokemon.abilities.map((a) => (
                              <span
                                key={a.ability.name}
                                className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-100 capitalize"
                              >
                                {formatName(a.ability.name)}
                                {a.is_hidden ? " (oculta)" : ""}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <ul className="space-y-2.5 py-1">
                        {pokemon.stats.map((item) => {
                          const pct = Math.min(
                            100,
                            Math.round((item.base_stat / 180) * 100)
                          );
                          return (
                            <li
                              key={item.stat.name}
                              className="grid grid-cols-[100px_36px_1fr] items-center gap-2.5 text-xs"
                            >
                              <span className="text-slate-300">
                                {STAT_NAMES_ES[item.stat.name] ||
                                  item.stat.name}
                              </span>
                              <span className="font-mono-num text-right font-bold text-white">
                                {item.base_stat}
                              </span>
                              <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${getStatBarColor(
                                    item.base_stat
                                  )}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )
                  ) : (
                    <div className="flex h-full items-center justify-center text-center text-xs text-slate-400">
                      {loading
                        ? "Consultando base de datos..."
                        : "Ingresá un Pokémon válido para ver sus datos."}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
