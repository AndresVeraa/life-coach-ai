import { getConfig } from '@/constants/config';
import { getSupabaseClient } from '@/services/db/supabaseClient';
import { useAuthStore } from '@/features/auth/auth.store';

/**
 * El coach ya no llama a Gemini directamente: usa la Edge Function `coach-ai`
 * (supabase/functions/coach-ai). La clave de Gemini vive solo en el servidor,
 * la función exige sesión válida y limita el uso diario por usuario.
 */
const COACH_FUNCTION = 'coach-ai';

// --- Tool Call types ---
export interface ToolCall {
  name: string;
  args: any;
}

export interface AIResponse {
  text: string;
  /** true si no hubo respuesta de la IA (red, límite, sesión): la UI ofrece Reintentar */
  isError?: boolean;
  toolCalls?: ToolCall[];
}

// System prompt que instruye a Gemini sobre sus capacidades
const getSystemPrompt = () => {
  const today = new Date();
  const todayLocale = today.toLocaleDateString('es-ES', { weekday: 'long' });
  const todayDayIndex = today.getDay();

  return `
Eres un Coach de Vida IA integrado en una app de productividad para estudiantes.
Tu nombre es "Coach IA". Eres empático, breve y motivador.

TIENES PODERES PARA MODIFICAR LA APP DEL USUARIO.

Cuando el usuario te pida crear un hábito, tarea, recordatorio o agendar algo en su horario:
1. Responde con un mensaje motivador y breve confirmando la acción.
2. AL FINAL de tu respuesta, incluye un bloque JSON con la acción a ejecutar.

Formatos JSON soportados (SIEMPRE dentro de \`\`\`json ... \`\`\`):

Para Hábitos/Tareas:
\`\`\`json
{"tool":"add_habit","args":{"title":"...","category":"cuerpo"|"mente"|"carrera"|"alma"|"deporte"|"cuidado"|"hidratacion","frequency":"once"|"daily","reminderTime":"HH:mm"}}
\`\`\`

Para Bloques de Horario/Clases:
\`\`\`json
{"tool":"add_schedule_block","args":{"title":"...","dayIndex":0-6,"startHour":5-23.5,"duration":0.5-4,"repeatsWeekly":false}}
\`\`\`
- dayIndex: 0=Domingo, 1=Lunes, 2=Martes, 3=Miércoles, 4=Jueves, 5=Viernes, 6=Sábado
- Se agenda en la próxima fecha de ese día (hoy incluido). repeatsWeekly: true solo si el usuario dice que se repite cada semana (ej. "todos los lunes").

REGLAS:
- Si el usuario dice "mañana", calcula el dayIndex correcto basado en que HOY es ${todayLocale} (dayIndex=${todayDayIndex}).
- Si no especifica hora, sugiere una razonable.
- Si no especifica categoría, infiere la más lógica.
- Si es una conversación normal sin petición de acción, NO incluyas JSON alguno.
- Siempre responde en español.
- Sé conciso: máximo 2-3 oraciones antes del JSON.
`.trim();
};

/**
 * Envía un mensaje al Coach IA con historial de conversación y capacidad de tool-calling
 */
export const sendMessageToGemini = async (
  history: { role: 'user' | 'assistant'; text: string }[],
  userMessage: string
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
      { role: 'user', parts: [{ text: getSystemPrompt() }] },
      { role: 'model', parts: [{ text: 'Entendido. Soy el Coach IA con poderes para gestionar hábitos y horarios. ¿En qué te ayudo?' }] },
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
          maxOutputTokens: 800,
        },
      },
    });
    if (error) {
      // FunctionsHttpError trae la respuesta HTTP en `context`
      const status = (error as { context?: { status?: number } }).context?.status;
      throw Object.assign(new Error(error.message), { response: { status } });
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';

    // Parsear respuesta buscando bloques JSON de tool calls
    const jsonMatch = rawText.match(/```json\s*\n?([\s\S]*?)\n?\s*```/);
    let toolCalls: ToolCall[] = [];
    let cleanText = rawText;

    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1].trim());
        if (parsed.tool && parsed.args) {
          toolCalls.push({ name: parsed.tool, args: parsed.args });
        }
        // Quitar el bloque JSON del texto visible
        cleanText = rawText.replace(jsonMatch[0], '').trim();
      } catch (e) {
        console.warn('⚠️ No se pudo parsear JSON de la IA:', e);
      }
    }

    return {
      text: cleanText || '¡Entendido!',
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
