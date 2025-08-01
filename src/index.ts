import dotenv from 'dotenv';
dotenv.config();
import fetch from 'node-fetch';
import { googleAI } from '@genkit-ai/googleai';
import { genkit, z } from 'genkit';

// Initialize Genkit with the Google AI plugin
const ai = genkit({
  plugins: [googleAI()],
  model: googleAI.model('gemini-2.5-flash', {
    temperature: 0.8
  }),
});

// Define input schema for weather prediction flow
const WeatherInputSchema = z.object({
  location: z.string().describe('Location for weather prediction'),
  date: z.string().optional().describe('Date for weather prediction (optional, defaults to today)'),
});

// Define output schema for weather prediction flow
const WeatherSchema = z.object({
  location: z.string(),
  date: z.string(),
  forecast: z.string(),
  temperatureC: z.number(),
  humidity: z.number(),
  windSpeedKph: z.number(),
});

// Define a weather prediction flow using WeatherAPI and AI for summary
export const weatherPredictionFlow = ai.defineFlow(
  {
    name: 'weatherPredictionFlow',
    inputSchema: WeatherInputSchema,
    outputSchema: WeatherSchema,
  },
  async (input) => {
    const apiKey = process.env.WEATHER_API_KEY;
    const location = "Chennai";

    if (!apiKey) throw new Error('WEATHER_API_KEY not set in environment');

    // Use WeatherAPI current weather endpoint
    //const url = `http://api.weatherapi.com/v1/current.json?key=${apiKey}&q=${encodeURIComponent(input.location)}`;
    function buildWeatherApiUrl(apiKey: string, location: string): string {
      return `http://api.weatherapi.com/v1/current.json?key=${apiKey}&q=${encodeURIComponent(location)}`;
    }


    const url = buildWeatherApiUrl(apiKey, location);
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch weather data');
    const data = await response.json() as any;

    // Prepare data for AI summary
    const weatherFacts = {
      location: data.location.name,
      date: data.location.localtime.split(' ')[0],
      temperatureC: data.current.temp_c,
      humidity: data.current.humidity,
      windSpeedKph: data.current.wind_kph,
      condition: data.current.condition.text,
    };

    // Use AI to generate a friendly forecast summary
    const prompt = `Given the following weather data for farmers, write a short, helpful forecast:
Location: ${weatherFacts.location}
Date: ${weatherFacts.date}
Temperature: ${weatherFacts.temperatureC}°C
Humidity: ${weatherFacts.humidity}%
Wind Speed: ${weatherFacts.windSpeedKph} kph
Condition: ${weatherFacts.condition}
Respond with a concise forecast and any farming advice if relevant.`;

    const { output } = await ai.generate({
      prompt,
      output: { schema: z.object({ forecast: z.string() }) },
    });

    if (!output) throw new Error('Failed to generate weather summary');

    return {
      location: weatherFacts.location,
      date: weatherFacts.date,
      forecast: output.forecast,
      temperatureC: weatherFacts.temperatureC,
      humidity: weatherFacts.humidity,
      windSpeedKph: weatherFacts.windSpeedKph,
    };
  }
);

// Run the weather prediction flow
async function main() {
  const weather = await weatherPredictionFlow({
    location: 'Chennai',
    // date is optional and ignored for current weather
  });
  console.log('Weather:', weather);
}
main().catch(console.error);