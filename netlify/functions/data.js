const WEATHER_API_KEY = process.env.WEATHER_API_KEY || "9d2477142448434885c141546252711";
const DEFAULT_LOCATION = process.env.WEATHER_LOCATION || "Jalandhar";
const DRY_THRESHOLD = 700;
const WET_THRESHOLD = 400;
const FORECAST_HOURS = 4;

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: cors(), body: "" };
  }
  if (event.httpMethod !== "POST") {
    return json(405, { error: "POST only" });
  }
  try {
    const { soilMoisture } = JSON.parse(event.body || "{}");
    if (soilMoisture === undefined) {
      return json(400, { error: "soilMoisture is required" });
    }

    let soilStatus = "";
    if (soilMoisture >= 950) soilStatus = "Air Dry";
    else if (soilMoisture >= DRY_THRESHOLD) soilStatus = "Threshold Dry";
    else if (soilMoisture >= WET_THRESHOLD) soilStatus = "Optimal Wet";
    else soilStatus = "Saturated";

    const soilIsDry = soilMoisture >= DRY_THRESHOLD;

    // fetch weather to decide pump
    let rainExpectedNext4h = false;
    let chanceOfRain = 0;
    let weather = null;
    try {
      const url = `https://api.weatherapi.com/v1/forecast.json?key=${WEATHER_API_KEY}&q=${encodeURIComponent(DEFAULT_LOCATION)}&days=1&aqi=no&alerts=no`;
      const resp = await fetch(url);
      if (resp.ok) {
        const data = await resp.json();
        const now = new Date();
        for (const h of data.forecast.forecastday[0].hour) {
          const diffH = (new Date(h.time) - now) / 3600000;
          if (diffH >= 0 && diffH <= FORECAST_HOURS) {
            if ((h.chance_of_rain || 0) > chanceOfRain) chanceOfRain = h.chance_of_rain;
            if (h.will_it_rain === 1 || (h.chance_of_rain || 0) >= 50) rainExpectedNext4h = true;
          }
        }
        weather = {
          text: data.current.condition.text,
          tempC: data.current.temp_c,
          location: data.location.name,
        };
      }
    } catch {}

    let pumpOn = false;
    let message = "";
    if (!soilIsDry) {
      message = "Soil not dry enough for irrigation.";
    } else if (rainExpectedNext4h) {
      message = "PUMP OVERRIDDEN: Rain expected within 4 hours.";
    } else {
      pumpOn = true;
      message = "Soil dry and no rain expected. Pump ON.";
    }

    return json(200, {
      soilMoisture,
      soilStatus,
      dryThreshold: DRY_THRESHOLD,
      pumpOn,
      rainExpectedNext4h,
      chanceOfRain,
      weather,
      message,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return json(500, { error: err.message });
  }
};

function cors() {
  return {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}
function json(statusCode, body) {
  return { statusCode, headers: cors(), body: JSON.stringify(body) };
}
