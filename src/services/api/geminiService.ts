import { getConfig } from '@/constants/config';
import { getSupabaseClient } from '@/services/db/supabaseClient';
import { useAuthStore } from '@/features/auth/auth.store';
import { parseToolCalls, upcomingDays, type ToolCall } from '@/features/coach/coachTools';
import { todayKey } from '@/shared/utils/date';

/**
 * El coach ya no llama a Gemini directamente: usa la Edge Function `coach-ai`
 * (supabase/functions/coach-ai). La clave de Gemini vive solo en el servidor,
 * la función exige sesión válida y limita el uso diario por usuario.
 */
const COACH_FUNCTION = 'coach-ai';

export type { ToolCall };

export interface AIResponse {
  text: string;
  /** true si no hubo respuesta de la IA (red, límite, sesión): la UI ofrece Reintentar */
  isError?: boolean;
  toolCalls?: ToolCall[];
}

/**
 * Prompt del Coach. Las herramientas descritas aquí deben coincidir con
 * executeToolCall (src/features/coach/coachTools.ts).
 * `context` es el resumen del día del usuario (coachContext.ts).
 */
export const getSystemPrompt = (context = '') => {
  const today = todayKey();
  const days = upcomingDays(today)
    .map((d, i) => `${i === 0 ? 'hoy' : i === 1 ? 'mañana' : d.name} = ${d.key}`)
    .join(', ');

  return `
Eres "Coach", el acompañante de una app para organizar el día. Hablas con personas de 15 a 75 años:
usa español sencillo, cálido y breve (2 o 3 oraciones), sin tecnicismos ni palabras en inglés.

La app tiene 4 cosas:
- Meta: algo que la persona quiere lograr a mediano o largo plazo. Se divide en Pasos.
- Paso: una acción concreta y pequeña (de 15 a 60 minutos). Puede ser de una meta o suelto.
- Rutina: algo que se repite (todos los días o ciertos días).
- Compromiso: una cita, clase o reunión con día y hora fijos.

Fechas: ${days}.

LO QUE SABES DEL DÍA DE LA PERSONA:
${context || 'Sin datos todavía.'}

PUEDES CAMBIAR LA APP con estas acciones. Cuando la persona pida crear, agendar o acomodar algo,
responde con una frase breve y AL FINAL agrega un bloque \`\`\`json con la acción, o con una lista
de acciones si son varias:

\`\`\`json
{"tool":"add_goal","args":{"title":"...","area":"cuerpo|mente|carrera|alma|deporte|cuidado|hidratacion","targetDate":"YYYY-MM-DD","steps":["primer paso","segundo paso","..."],"firstStepTime":"HH:mm"}}
\`\`\`
- Crea una meta con 3 a 5 pasos pequeños y concretos, en orden. El primer paso queda para hoy.
- targetDate y firstStepTime son opcionales.

\`\`\`json
{"tool":"add_step","args":{"title":"...","date":"YYYY-MM-DD","time":"HH:mm","goalId":"id de una meta activa (opcional)"}}
\`\`\`

\`\`\`json
{"tool":"schedule_step","args":{"stepId":"id de un paso pendiente","date":"YYYY-MM-DD","time":"HH:mm"}}
\`\`\`
- Para acomodar pendientes: usa solo ids de la lista de pasos pendientes y pon cada uno en una hora libre.

\`\`\`json
{"tool":"add_routine","args":{"title":"...","area":"cuerpo|mente|carrera|alma|deporte|cuidado|hidratacion","frequency":"daily|custom","days":[1,3,5],"reminderTime":"HH:mm"}}
\`\`\`
- days solo con frequency "custom": 0=domingo, 1=lunes … 6=sábado.

\`\`\`json
{"tool":"add_commitment","args":{"title":"...","date":"YYYY-MM-DD","time":"HH:mm","durationMin":60,"repeatsWeekly":false}}
\`\`\`
- repeatsWeekly true solo si dice que se repite cada semana ("todos los lunes").

REGLAS:
- Si la persona quiere "dividir una meta grande", pregunta cuál meta si no la dijo; luego usa add_goal.
- Si tiene "muchas cosas hoy", ayúdala a elegir 1 a 3 esenciales de sus pendientes y explica por qué. Solo crea o mueve algo si lo pide.
- Si quiere "acomodar pendientes", propone horas dentro de sus horas libres y usa schedule_step.
- Nunca inventes ids. No uses fechas pasadas.
- Si es solo conversación, no incluyas JSON.
`.trim();
};

/**
 * Envía un mensaje al Coach IA con historial de conversación y capacidad de tool-calling
 */
export const sendMessageToGemini = async (
  history: { role: 'user' | 'assistant'; text: string }[],
  userMessage: string,
  context = ''
): Promise<AIResponse> => {
  const accessToken = await useAuthStore.getState().getAccessToken();
  if (!accessToken) {
    return { text: '🔒 Inicia sesión de nuevo para hablar con tu Coach.', isError: true };
  }

  try {
    // Sanitizar historial: asegurar alternancia user/model y sin textos vacíos
    const sanitized: { role: string; parts: { text: string }[] }[] = [];
    for (const msg of history) {
      const role = msg.role === 'assistant' ? 'model' : 'user';
      const text = (msg.text || '').trim();
      if (!text) continue;
      // Si el último rol es igual, fusionar texto para evitar roles consecutivos
      if (sanitized.length > 0 && sanitized[sanitized.length - 1].role === role) {
        sanitized[sanitized.length - 1].parts[0].text += '\n' + text;
      } else {
        sanitized.push({ role, parts: [{ text }] });
      }
    }

    // Construir contenido final con system prompt + historial + mensaje actual
    const contents = [
      { role: 'user', parts: [{ text: getSystemPrompt(context) }] },
      { role: 'model', parts: [{ text: 'Entendido. Soy tu Coach: puedo crear metas, pasos, rutinas y compromisos. ¿En qué te ayudo?' }] },
      ...sanitized,
      { role: 'user', parts: [{ text: userMessage }] },
    ];

    // Verificación final: si el penúltimo es 'user' y el último también, fusionar
    for (let i = contents.length - 1; i > 0; i--) {
      if (contents[i].role === contents[i - 1].role) {
        contents[i - 1].parts[0].text += '\n' + contents[i].parts[0].text;
        contents.splice(i, 1);
      }
    }

    const supabase = getSupabaseClient({ accessToken });
    const { data, error } = await supabase.functions.invoke(COACH_FUNCTION, {
      body: {
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1024,
        },
      },
    });
    if (error) {
      // FunctionsHttpError trae la respuesta HTTP en `context`
      const status = (error as { context?: { status?: number } }).context?.status;
      throw Object.assign(new Error(error.message), { response: { status } });
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';

    const { text, toolCalls } = parseToolCalls(rawText);
    return {
      text: text || (toolCalls.length ? '¡Listo!' : 'No tengo respuesta para eso. ¿Me lo cuentas de otra forma?'),
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
    };
  } catch (error: any) {
    // Log detallado del error para debugging
    const config = getConfig();
    if (config.env.DEBUG_MODE) {
      console.error('❌ Gemini Error:', error.message);
      if (error.response?.data) {
        console.error('❌ Gemini Response Body:', JSON.stringify(error.response.data, null, 2));
      }
    }

    let errorMsg = 'Lo siento, tuve un problema de conexión.';
    const status = error.response?.status;
    if (status === 400) {
      errorMsg = '⚠️ No pude procesar ese mensaje. Intenta escribirlo de otra forma.';
    } else if (status === 401) {
      errorMsg = '🔒 Tu sesión expiró. Vuelve a iniciar sesión.';
    } else if (status === 429) {
      errorMsg = '⏳ Alcanzaste el límite de mensajes de hoy. Vuelve mañana.';
    } else if (status === 404) {
      errorMsg = '🛠️ El Coach aún no está desplegado en el servidor (función coach-ai).';
    } else if (/network|fetch/i.test(error.message || '')) {
      errorMsg = '📡 Sin conexión a internet.';
    }

    return { text: errorMsg, isError: true };
  }
};
