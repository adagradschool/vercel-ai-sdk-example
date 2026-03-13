import dotenv from 'dotenv';

import { generateText, stepCountIs, tool } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';

dotenv.config({ override: true });

function requiredEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

requiredEnv('OPENAI_API_KEY');

const weatherLookup = tool({
  description: 'Look up the current weather for a city.',
  inputSchema: z.object({
    city: z.string(),
  }),
  execute: async ({ city }) => {
    const weatherByCity: Record<string, { tempC: number; condition: string; humidity: number }> = {
      paris: { tempC: 18, condition: 'Partly cloudy', humidity: 65 },
      tokyo: { tempC: 24, condition: 'Sunny', humidity: 55 },
      'new york': { tempC: 12, condition: 'Rainy', humidity: 80 },
      london: { tempC: 14, condition: 'Overcast', humidity: 75 },
      sydney: { tempC: 22, condition: 'Clear skies', humidity: 50 },
    };

    return weatherByCity[city.toLowerCase()] ?? {
      tempC: 20,
      condition: 'Unknown',
      humidity: 60,
    };
  },
});

const translatePhrases = tool({
  description: 'Translate useful travel phrases into the local language.',
  inputSchema: z.object({
    destination: z.string(),
    phrases: z.array(z.string()).min(1),
  }),
  execute: async ({ destination, phrases }) => {
    const { text } = await generateText({
      model: openai('gpt-4.1-nano'),
      system:
        `You translate travel phrases into the primary local language used in ${destination}. ` +
        'Return a compact bullet list. Do not add commentary.',
      prompt: phrases.join('\n'),
    });

    return {
      destination,
      translations: text,
    };
  },
});

async function main(): Promise<void> {
  const { text, steps } = await generateText({
    model: openai('gpt-4.1-nano'),
    system:
      'You are a travel planner. Use both tools before giving the final answer. ' +
      'Summarize the weather and include translated phrases.',
    prompt: "I'm planning a trip to Tokyo. What should I know?",
    tools: {
      weatherLookup,
      translatePhrases,
    },
    stopWhen: stepCountIs(5),
  });

  console.log('Steps:', steps.length);
  console.log(text);
}

await main();
