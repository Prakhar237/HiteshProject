// Serverless functions are stateless — there's no persisted sensor data on Netlify.
// The dashboard gracefully shows "Data Will Display / once connected" when this
// returns an empty object, which is the intended deployed behavior.
exports.handler = async () => ({
  statusCode: 200,
  headers: {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  },
  body: "{}",
});
