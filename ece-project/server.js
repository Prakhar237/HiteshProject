// backend/server.js
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const axios = require("axios");

const app = express();
const PORT = 3001;

// ------------ CONFIG (EDIT THESE) ------------

// 1) Weather API config (WeatherAPI.com)
const WEATHER_API_KEY = "9d2477142448434885c141546252711";  // <-- PUT YOUR KEY HERE
const WEATHER_LOCATION = "Jalandhar";                 // city or "lat,long"

// 2) Soil moisture thresholds (from Table I) :contentReference[oaicite:3]{index=3}
const DRY_THRESHOLD = 700;   // 700–850 -> Threshold Dry
const WET_THRESHOLD = 400;   // 400–699 -> Optimal Wets

// 3) How many hours ahead to check for rain (flowchart: 4 hours) :contentReference[oaicite:4]{index=4}
const FORECAST_HOURS = 4;

// ------------ MIDDLEWARE ------------
app.use(cors());
app.use(bodyParser.json());
app.use(express.static("../public")); // serve index.html, css, js
app.use("/images", express.static("../Images")); // mood-based hero wallpapers

// ------------ STATE ------------
let latestData = null; // will store last decision + sensor + weather

// ------------ WEATHER HELPER ------------
async function getWeatherForecast() {
  try {
    const url = `http://api.weatherapi.com/v1/forecast.json?key=${WEATHER_API_KEY}&q=${encodeURIComponent(
      WEATHER_LOCATION
    )}&days=1&aqi=no&alerts=no`;

    const resp = await axios.get(url);
    const data = resp.data;

    const now = new Date();
    const hours = data.forecast.forecastday[0].hour;

    let rainExpectedNext4h = false;
    let maxChance = 0;

    for (const h of hours) {
      const t = new Date(h.time);
      const diffHours = (t - now) / (1000 * 60 * 60);
      if (diffHours >= 0 && diffHours <= FORECAST_HOURS) {
        const chance = h.chance_of_rain || 0;
        if (chance > maxChance) maxChance = chance;
        if (h.will_it_rain === 1 || chance >= 50) {
          rainExpectedNext4h = true;
        }
      }
    }

    return {
      rainExpectedNext4h,
      maxChanceNext4h: maxChance,
      text: data.current.condition.text,
      tempC: data.current.temp_c,
      location: data.location.name,
    };
  } catch (err) {
    console.error("Weather API error:", err.message);
    return null;
  }
}

// ------------ CORE ROUTES ------------

/**
 * ESP8266 sends soil value here
 * Body JSON: { soilMoisture: <0-1023> }
 * Server replies with decision + weather:
 * { soilMoisture, soilStatus, pumpOn, rainExpectedNext4h, weather, message }
 */
app.post("/api/data", async (req, res) => {
  try {
    const { soilMoisture } = req.body;

    if (soilMoisture === undefined) {
      return res.status(400).json({ error: "soilMoisture is required" });
    }

    // --- classify soil based on Table I :contentReference[oaicite:5]{index=5}
    let soilStatus = "";
    if (soilMoisture >= 950) soilStatus = "Air Dry";
    else if (soilMoisture >= DRY_THRESHOLD) soilStatus = "Threshold Dry";
    else if (soilMoisture >= WET_THRESHOLD) soilStatus = "Optimal Wet";
    else soilStatus = "Saturated";

    const soilIsDry = soilMoisture >= DRY_THRESHOLD;

    // --- get weather
    const weather = await getWeatherForecast();

    let rainExpectedNext4h = false;
    let chanceOfRain = 0;

    if (weather) {
      rainExpectedNext4h = weather.rainExpectedNext4h;
      chanceOfRain = weather.maxChanceNext4h;
    }

    // --- dual-input decision logic (Fig. 2) :contentReference[oaicite:6]{index=6}
    let pumpOn = false;
    let message = "";

    if (!soilIsDry) {
      pumpOn = false;
      message = "Soil not dry enough for irrigation.";
    } else if (rainExpectedNext4h) {
      pumpOn = false;
      message = "PUMP OVERRIDDEN: Rain expected within 4 hours.";
    } else {
      pumpOn = true;
      message = "Soil dry and no rain expected. Pump ON.";
    }

    const payload = {
      soilMoisture,
      soilStatus,
      dryThreshold: DRY_THRESHOLD,
      pumpOn,
      rainExpectedNext4h,
      chanceOfRain,
      weather: weather
        ? {
            text: weather.text,
            tempC: weather.tempC,
            location: weather.location,
          }
        : null,
      message,
      timestamp: new Date().toLocaleTimeString()+" "+new Date().toLocaleDateString(),};
    console.log("Sensor update:", payload);

    latestData = payload;
    return res.json(payload);
  } catch (err) {
    console.error("Error in /api/data:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Frontend uses this to show latest status
app.get("/api/status", (req, res) => {
  const data = latestData || {};
  res.json(data);
});

// Location search (proxied so the API key stays server-side)
app.get("/api/search", async (req, res) => {
  try {
    const q = (req.query.q || "").toString().trim();
    if (!q) return res.json([]);
    const url = `http://api.weatherapi.com/v1/search.json?key=${WEATHER_API_KEY}&q=${encodeURIComponent(q)}`;
    const resp = await axios.get(url);
    res.json(resp.data);
  } catch (err) {
    console.error("Search error:", err.message);
    res.status(500).json({ error: "Search failed" });
  }
});

// Live weather (plus hourly forecast) for the dashboard, independent of the ESP8266
app.get("/api/weather", async (req, res) => {
  try {
    const qOverride = (req.query.q || "").toString().trim();
    const location = qOverride || WEATHER_LOCATION;
    const url = `http://api.weatherapi.com/v1/forecast.json?key=${WEATHER_API_KEY}&q=${encodeURIComponent(
      location
    )}&days=1&aqi=no&alerts=no`;
    const resp = await axios.get(url);
    const data = resp.data;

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

    res.json({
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
    console.error("Weather API error:", err.message);
    res.status(500).json({ error: "Weather fetch failed" });
  }
});

// ------------ START SERVER ------------
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
