const WMO = {
  0: "☀️",
  1: "🌤️",
  2: "⛅",
  3: "☁️",
  45: "🌫️",
  48: "🌫️",
  51: "🌦️",
  53: "🌦️",
  55: "🌧️",
  61: "🌧️",
  63: "🌧️",
  65: "🌧️",
  71: "🌨️",
  73: "🌨️",
  75: "❄️",
  80: "🌦️",
  81: "🌧️",
  82: "⛈️",
  95: "⛈️",
  96: "⛈️",
  99: "⛈️",
};

function formatPlace(hit) {
  return [hit.name, hit.admin1, hit.country_code].filter(Boolean).join(", ");
}

export async function geocodeCity(query, { count = 8, language = "en" } = {}) {
  const q = String(query || "").trim();
  if (!q) throw new Error("Enter a city name");

  const url =
    "https://geocoding-api.open-meteo.com/v1/search?" +
    new URLSearchParams({
      name: q,
      count: String(Math.min(Math.max(count, 1), 10)),
      language: language === "id" ? "id" : "en",
      format: "json",
    });

  const res = await fetch(url);
  if (!res.ok) throw new Error("City lookup failed");
  const data = await res.json();
  const hits = Array.isArray(data?.results) ? data.results : [];
  if (!hits.length) throw new Error("City not found");

  return hits.map((hit) => ({
    name: formatPlace(hit),
    lat: hit.latitude,
    lon: hit.longitude,
  }));
}

export async function fetchWeather({ lat, lon, unit = "celsius" }) {
  if (lat == null || lon == null) throw new Error("Weather location missing");

  const url =
    "https://api.open-meteo.com/v1/forecast?" +
    new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      current: "temperature_2m,weather_code",
      temperature_unit: unit === "fahrenheit" ? "fahrenheit" : "celsius",
      timezone: "auto",
    });

  const res = await fetch(url);
  if (!res.ok) throw new Error("Weather fetch failed");
  const data = await res.json();
  const code = data?.current?.weather_code;
  const temp = data?.current?.temperature_2m;
  if (temp == null) throw new Error("Weather unavailable");

  return {
    temp,
    unitLabel: unit === "fahrenheit" ? "°F" : "°C",
    icon: WMO[code] || "🌡️",
  };
}
