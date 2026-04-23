const WEATHER_API_KEY = process.env.WEATHER_API_KEY || "9d2477142448434885c141546252711";

exports.handler = async (event) => {
  try {
    const q = (event.queryStringParameters?.q || "").trim();
    if (!q) return json(200, []);
    const url = `https://api.weatherapi.com/v1/search.json?key=${WEATHER_API_KEY}&q=${encodeURIComponent(q)}`;
    const resp = await fetch(url);
    if (!resp.ok) return json(resp.status, { error: "Search failed" });
    const data = await resp.json();
    return json(200, data);
  } catch (err) {
    return json(500, { error: err.message });
  }
};

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
    body: JSON.stringify(body),
  };
}
