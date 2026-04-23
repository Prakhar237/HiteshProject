const WEATHER_API_KEY = process.env.WEATHER_API_KEY || "9d2477142448434885c141546252711";
const DEFAULT_LOCATION = process.env.WEATHER_LOCATION || "Jalandhar";
const FORECAST_HOURS = 4;

exports.handler = async (event) => {
  try {
    const qOverride = (event.queryStringParameters?.q || "").trim();
    const location = qOverride || DEFAULT_LOCATION;
    const url = `https://api.weatherapi.com/v1/forecast.json?key=${WEATHER_API_KEY}&q=${encodeURIComponent(location)}&days=1&aqi=no&alerts=no`;

    const resp = await fetch(url);
    if (!resp.ok) {
      return json(resp.status, { error: "Weather fetch failed" });
    }
    const data = await resp.json();

    const now = new Date();
    const hours = data.forecast.forecastday[0].hour.map((h) => ({
      time: h.time,
      tempC: h.temp_c,
      condition: h.condition.text,
      icon: h.condition.icon,
      chanceOfRain: h.chance_of_rain,
      willItRain: h.will_it_rain === 1,
      isFuture: new Date(h.time) >= new Date(now.getTime() - 60 * 60 * 1000),
    }));

    let rainExpectedNext4h = false;
    let maxChance = 0;
    for (const h of hours) {
      const diffHours = (new Date(h.time) - now) / (1000 * 60 * 60);
      if (diffHours >= 0 && diffHours <= FORECAST_HOURS) {
        if (h.chanceOfRain > maxChance) maxChance = h.chanceOfRain;
        if (h.willItRain || h.chanceOfRain >= 50) rainExpectedNext4h = true;
      }
    }

    return json(200, {
      location: {
        name: data.location.name,
        region: data.location.region,
        country: data.location.country,
        localtime: data.location.localtime,
      },
      current: {
        tempC: data.current.temp_c,
        feelsLikeC: data.current.feelslike_c,
        condition: data.current.condition.text,
        icon: data.current.condition.icon,
        humidity: data.current.humidity,
        windKph: data.current.wind_kph,
        windDir: data.current.wind_dir,
        pressureMb: data.current.pressure_mb,
        uv: data.current.uv,
        isDay: data.current.is_day === 1,
        lastUpdated: data.current.last_updated,
      },
      forecastToday: {
        maxTempC: data.forecast.forecastday[0].day.maxtemp_c,
        minTempC: data.forecast.forecastday[0].day.mintemp_c,
        avgTempC: data.forecast.forecastday[0].day.avgtemp_c,
        dailyChanceOfRain: data.forecast.forecastday[0].day.daily_chance_of_rain,
        sunrise: data.forecast.forecastday[0].astro.sunrise,
        sunset: data.forecast.forecastday[0].astro.sunset,
      },
      hours,
      rainExpectedNext4h,
      maxChanceNext4h: maxChance,
    });
  } catch (err) {
    return json(500, { error: err.message });
  }
};

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=60",
      "Access-Control-Allow-Origin": "*",
    },
    body: JSON.stringify(body),
  };
}
