// FitTrack Coach: Gemini API + existing database tools.
// Har request mein sirf authenticated user ka apna context use hota hai.
const { buildSystemPrompt } = require('./coachPrompt.service');
const { GoogleGenAI } = require('@google/genai');
const ApiError = require('../utils/ApiError');
const {
  toolDefs,
  runTool,
} = require('./coachTools.service');

const MAX_STEPS = 8;

// Primary model busy ho to foran agle model par (wait ke baghair). Quota/overload har model ka alag hota hai.
const MODELS = () => [
  process.env.COACH_MODEL || 'gemini-3.5-flash',
  ...(process.env.COACH_FALLBACK_MODELS || 'gemini-3.5-flash-lite')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
];

let client;

function getClient() {
  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    throw new ApiError(
      503,
      'The AI coach is not configured. Add GEMINI_API_KEY to server/.env and restart the server.',
      { code: 'COACH_NOT_CONFIGURED' }
    );
  }

  if (!client) {
    client = new GoogleGenAI({ apiKey: key });
  }

  return client;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Gemini temporary server errors identify karo.
function getErrorStatus(error) {
  return Number(
    error?.status ||
    error?.statusCode ||
    error?.code ||
    error?.response?.status ||
    0
  );
}

function isRetryableError(error) {
  const status = getErrorStatus(error);

  return (
    [500, 502, 503, 504].includes(status) ||
    /UNAVAILABLE|high demand|overloaded|timeout|timed out|abort|fetch failed|ETIMEDOUT|ECONNRESET/i.test(error?.message || error?.name || '')
  );
}

// Gemini request: model busy / quota / not found ho to agle model par foran switch.
async function generateWithRetry(api, request) {
  const models = [...new Set(MODELS())];
  let lastError;

  for (let i = 0; i < models.length; i += 1) {
    try {
      return await api.models.generateContent({ ...request, model: models[i] });
    } catch (error) {
      lastError = error;
      const status = getErrorStatus(error);
      const tryNext = isRetryableError(error) || status === 404 || status === 429;

      if (!tryNext || i === models.length - 1) {
        throw error;
      }

      console.warn(`Gemini model ${models[i]} failed (${status}). Trying ${models[i + 1]}.`);
      await wait(400);
    }
  }

  throw lastError;
}

function systemPrompt(ctx) {
  return buildSystemPrompt(ctx);
}

// Convert stored chat history into Gemini conversation format.
function toMessages(history) {
  const out = [];

  for (const m of history) {
    const messageText = (m.text || '').trim();

    if (!messageText) continue;

    const role = m.role === 'assistant' ? 'model' : 'user';
    const last = out[out.length - 1];

    if (last && last.role === role) {
      last.parts[0].text += `\n${messageText}`;
    } else {
      out.push({
        role,
        parts: [{ text: messageText }],
      });
    }
  }

  while (out.length && out[0].role !== 'user') {
    out.shift();
  }

  return out;
}

// Convert existing Anthropic-style tool definitions into Gemini declarations.
function getGeminiTools() {
  const functionDeclarations = toolDefs.map((tool) => {
    const declaration = {
      name: tool.name,
      description: tool.description,
    };

    const schema = tool.input_schema;

    if (schema && Object.keys(schema.properties || {}).length > 0) {
      declaration.parametersJsonSchema = schema;
    } else {
      declaration.parametersJsonSchema = {
        type: 'object',
        properties: {},
      };
    }

    return declaration;
  });

  return [{ functionDeclarations }];
}

function mapApiError(error) {
  if (error instanceof ApiError) return error;

  const status = getErrorStatus(error);

  if (status === 400 || status === 401 || status === 403) {
    console.error('Gemini configuration/API error:', error?.message);

    return new ApiError(
      503,
      'Gemini API request failed. Check your API key, model name and API configuration.',
      { code: 'COACH_BAD_KEY' }
    );
  }

  if (status === 429) {
    return new ApiError(
      429,
      'The coach is busy or the API quota has been reached. Please try again later.',
      { code: 'COACH_BUSY' }
    );
  }

  if (status === 503) {
    return new ApiError(
      503,
      'Gemini is currently experiencing high demand. Please try again in a few moments.',
      { code: 'COACH_TEMPORARILY_UNAVAILABLE' }
    );
  }

  console.error('Gemini Coach error:', status, error?.message);

  return new ApiError(
    502,
    'The coach could not answer right now. Please try again.',
    { code: 'COACH_FAILED' }
  );
}

/**
 * history: previous messages from database
 * text: new user message
 * ctx: { userId, user, tz }
 *
 * returns { text, actions[], cards[] }
 */
async function runCoach({ ctx, history, text }) {
  const api = getClient();
  const system = systemPrompt(ctx);

  const contents = [
    ...toMessages(history),
    {
      role: 'user',
      parts: [{ text }],
    },
  ];

  const actions = [];
  const cards = [];

  let reply = '';

  try {
    for (let step = 0; step < MAX_STEPS; step += 1) {
      const response = await generateWithRetry(api, {
        contents,
        config: {
          systemInstruction: system,
          maxOutputTokens: 1500,
          tools: getGeminiTools(),
          toolConfig: {
            functionCallingConfig: {
              mode: 'AUTO',
            },
          },
        },
      });

      const candidate = response.candidates?.[0];
      const responseContent = candidate?.content;

      if (!responseContent) {
        reply = response.text?.trim() || '';
        break;
      }

      contents.push(responseContent);

      const calls = response.functionCalls || [];

      if (!calls.length) {
        reply = response.text?.trim() || '';
        break;
      }

      const functionResponses = [];

      for (const call of calls) {
        try {
          const result = await runTool(
            call.name,
            call.args || {},
            ctx
          );

          if (result.action) {
            actions.push(result.action);
          }

          if (result.card) {
            cards.push(result.card);
          }

          functionResponses.push({
            functionResponse: {
              name: call.name,
              response: {
                result: result.result ?? {},
              },
            },
          });
        } catch (toolError) {
          console.error(
            `Coach tool error (${call.name}):`,
            toolError?.message
          );

          functionResponses.push({
            functionResponse: {
              name: call.name,
              response: {
                error: String(
                  toolError.message || 'Tool failed'
                ).slice(0, 400),
              },
            },
          });
        }
      }

      contents.push({
        role: 'user',
        parts: functionResponses,
      });
    }
  } catch (error) {
    throw mapApiError(error);
  }

  if (!reply) {
    reply = actions.length
      ? 'Done!'
      : 'Sorry, I could not finish that. Please try again.';
  }

  return {
    text: reply,
    actions,
    cards,
  };
}

module.exports = { runCoach };