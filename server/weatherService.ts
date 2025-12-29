interface WeatherData {
  temperature: number;
  feelsLike: number;
  humidity: number;
  weatherCode: number;
  weatherDescription: string;
  isRaining: boolean;
  isCold: boolean;
  isHot: boolean;
  isModerate: boolean;
}

const WEATHER_CODES: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  61: "Slight rain",
  63: "Moderate rain",
  65: "Heavy rain",
  66: "Light freezing rain",
  67: "Heavy freezing rain",
  71: "Slight snow",
  73: "Moderate snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Slight rain showers",
  81: "Moderate rain showers",
  82: "Violent rain showers",
  85: "Slight snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with slight hail",
  99: "Thunderstorm with heavy hail",
};

const RAINY_CODES = [51, 53, 55, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];

export async function getWeather(latitude: number, longitude: number): Promise<WeatherData | null> {
  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", latitude.toString());
    url.searchParams.set("longitude", longitude.toString());
    url.searchParams.set("current", "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code");
    url.searchParams.set("timezone", "auto");

    const response = await fetch(url.toString());
    
    if (!response.ok) {
      console.error("Weather API error:", response.status);
      return null;
    }

    const data = await response.json();
    const current = data.current;

    if (!current) {
      console.error("No current weather data in response");
      return null;
    }

    const temperature = current.temperature_2m;
    const feelsLike = current.apparent_temperature;
    const humidity = current.relative_humidity_2m;
    const weatherCode = current.weather_code;

    const weatherDescription = WEATHER_CODES[weatherCode] || "Unknown";
    const isRaining = RAINY_CODES.includes(weatherCode);
    const isCold = temperature < 10;
    const isHot = temperature > 25;
    const isModerate = !isCold && !isHot;

    return {
      temperature,
      feelsLike,
      humidity,
      weatherCode,
      weatherDescription,
      isRaining,
      isCold,
      isHot,
      isModerate,
    };
  } catch (error) {
    console.error("Failed to fetch weather:", error);
    return null;
  }
}

export function getWeatherOutfitContext(weather: WeatherData): string {
  const parts: string[] = [];

  parts.push(`Current weather: ${weather.weatherDescription}, ${weather.temperature}°C (feels like ${weather.feelsLike}°C).`);

  if (weather.isCold) {
    parts.push("It's cold outside - recommend warm layers, jackets, sweaters, and closed-toe shoes.");
  } else if (weather.isHot) {
    parts.push("It's warm/hot outside - recommend lightweight, breathable fabrics, shorts, tank tops, and sandals or light sneakers.");
  } else {
    parts.push("The temperature is moderate - light layers work well, consider a light jacket for cooler moments.");
  }

  if (weather.isRaining) {
    parts.push("It's raining or expected to rain - recommend waterproof outerwear, rain jacket, umbrella-friendly outfit, and water-resistant shoes.");
  }

  if (weather.humidity > 70) {
    parts.push("High humidity - recommend breathable, moisture-wicking fabrics that won't feel sticky.");
  }

  return parts.join(" ");
}
