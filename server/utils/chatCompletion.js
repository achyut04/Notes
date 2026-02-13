const fetch = require("node-fetch");
require("dotenv").config();

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

async function chatCompletion({ model, messages }) {
  console.log(
    "Sending chat completion request to OpenRouter with model:",
    model,
  );
  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
      }),
    },
  );
  console.log("OpenRouter API response status:", response);
  if (!response.ok) {
    console.log("OpenRouter API response not ok:", response);
    const errorText = await response.text();
    throw new Error(errorText);
  }

  return response.json();
}

module.exports = { chatCompletion };
