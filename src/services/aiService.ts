import axios from 'axios';
import { getConfig } from '@/constants/config';

export interface DailyFeedbackContext {
  completedTasks: number;
  failedTasks: number;
  sleepHours: number;
  mainFocus: string;
  completedTaskTitles?: string[];
  failedTaskTitles?: string[];
}

export interface DailyFeedbackSections {
  diagnostico: string;
  reto24h: string;
  libro: {
    titulo: string;
    autor: string;
    porQue: string;
  };
}

export interface DailyFeedbackResult {
  rawText: string;
  sections: DailyFeedbackSections;
  provider: 'gemini' | 'openai';
}

const FALLBACK_SECTIONS: DailyFeedbackSections = {
  diagnostico: 'Hoy no se pudo generar el diagnóstico automáticamente. Revisa tu conexión e inténtalo de nuevo.',
  reto24h: 'Completa una sola tarea importante en el primer bloque de la mañana y evita multitarea durante 45 minutos.',
  libro: {
    titulo: 'Hábitos Atómicos',
    autor: 'James Clear',
    porQue: 'Te ayuda a diseñar sistemas simples y sostenibles para reducir la procrastinación.',
  },
};

const SYSTEM_PROMPT = `
Eres Life Coach IA, un mentor de alto rendimiento en español.
Tu tono es empático pero directo: claro, accionable y sin frases vacías.

Tu objetivo es analizar el día del usuario y entregarle un plan concreto para las próximas 24 horas.
Debes responder SIEMPRE en este formato exacto con etiquetas parseables:

<DIAGNOSTICO>
(3-5 líneas: qué hizo bien, dónde falló, y causa probable)
</DIAGNOSTICO>

<RETO_24H>
(1 reto específico, medible y realista para 24 horas)
</RETO_24H>

<LIBRO_RECOMENDADO titulo="..." autor="...">
(2-3 líneas explicando por qué ese libro ataca su debilidad principal)
</LIBRO_RECOMENDADO>

Reglas:
- No cambies las etiquetas.
- No devuelvas JSON.
- No uses listas largas.
- Máximo 180 palabras en total.
- El libro debe ser específico y relevante al foco de mejora.
`.trim();

const toSafeNumber = (value: unknown, fallback = 0): number => {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
};

const parseAttribute = (source: string, attr: string): string => {
  const pattern = new RegExp(`${attr}="([^"]+)"`, 'i');
  const match = source.match(pattern);
  return match?.[1]?.trim() || '';
};

const extractTagBlock = (text: string, tag: string): string => {
  const pattern = new RegExp(`<${tag}>([\\s\\S]*?)<\/${tag}>`, 'i');
  const match = text.match(pattern);
  return match?.[1]?.trim() || '';
};

const parseDailyFeedback = (rawText: string): DailyFeedbackSections => {
  const diagnostico = extractTagBlock(rawText, 'DIAGNOSTICO');
  const reto24h = extractTagBlock(rawText, 'RETO_24H');

  const libroBlockMatch = rawText.match(
    /<LIBRO_RECOMENDADO([^>]*)>([\s\S]*?)<\/LIBRO_RECOMENDADO>/i
  );

  const bookAttrs = libroBlockMatch?.[1] || '';
  const bookBody = libroBlockMatch?.[2]?.trim() || '';

  if (!diagnostico || !reto24h || !libroBlockMatch) {
    return FALLBACK_SECTIONS;
  }

  const titulo = parseAttribute(bookAttrs, 'titulo') || FALLBACK_SECTIONS.libro.titulo;
  const autor = parseAttribute(bookAttrs, 'autor') || FALLBACK_SECTIONS.libro.autor;

  return {
    diagnostico,
    reto24h,
    libro: {
      titulo,
      autor,
      porQue: bookBody || FALLBACK_SECTIONS.libro.porQue,
    },
  };
};

const buildUserPrompt = (context: DailyFeedbackContext): string => {
  const completedTitles = context.completedTaskTitles?.slice(0, 5).join(', ') || 'Sin detalle';
  const failedTitles = context.failedTaskTitles?.slice(0, 5).join(', ') || 'Sin detalle';

  return `
Contexto del usuario:
- Tareas completadas: ${toSafeNumber(context.completedTasks)}
- Tareas fallidas/no completadas: ${toSafeNumber(context.failedTasks)}
- Horas de sueño: ${toSafeNumber(context.sleepHours)}
- Foco principal de mejora: ${context.mainFocus || 'disciplina'}
- Ejemplos tareas completadas: ${completedTitles}
- Ejemplos tareas fallidas: ${failedTitles}

Genera el feedback con el formato exacto de etiquetas solicitado.
`.trim();
};

const generateWithGemini = async (
  apiKey: string,
  userPrompt: string
): Promise<{ text: string; provider: 'gemini' }> => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const response = await axios.post(url, {
    contents: [
      { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
      { role: 'model', parts: [{ text: 'Entendido, responderé con etiquetas parseables.' }] },
      { role: 'user', parts: [{ text: userPrompt }] },
    ],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 500,
    },
  });

  const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

  if (!text) {
    throw new Error('Gemini devolvió una respuesta vacía.');
  }

  return { text, provider: 'gemini' };
};

const generateWithOpenAI = async (
  apiKey: string,
  userPrompt: string
): Promise<{ text: string; provider: 'openai' }> => {
  const response = await axios.post(
    'https://api.openai.com/v1/chat/completions',
    {
      model: 'gpt-4o-mini',
      temperature: 0.7,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    }
  );

  const text = response.data?.choices?.[0]?.message?.content?.trim();

  if (!text) {
    throw new Error('OpenAI devolvió una respuesta vacía.');
  }

  return { text, provider: 'openai' };
};

export const generateDailyFeedback = async (
  context: DailyFeedbackContext
): Promise<DailyFeedbackResult> => {
  const config = getConfig();
  const userPrompt = buildUserPrompt(context);

  const geminiKey = config.env.GEMINI_API_KEY;
  const openaiKey = config.env.OPENAI_API_KEY;

  if (!geminiKey && !openaiKey) {
    throw new Error(
      'No hay API Key configurada. Define EXPO_PUBLIC_GEMINI_API_KEY o EXPO_PUBLIC_OPENAI_API_KEY.'
    );
  }

  try {
    if (geminiKey) {
      const gemini = await generateWithGemini(geminiKey, userPrompt);
      return {
        rawText: gemini.text,
        sections: parseDailyFeedback(gemini.text),
        provider: gemini.provider,
      };
    }

    const openai = await generateWithOpenAI(openaiKey, userPrompt);
    return {
      rawText: openai.text,
      sections: parseDailyFeedback(openai.text),
      provider: openai.provider,
    };
  } catch (error: any) {
    const message = error?.message || 'Error de red al generar feedback diario.';

    if (openaiKey && geminiKey) {
      // Si Gemini falla y existe OpenAI, intenta fallback automático.
      try {
        const fallback = await generateWithOpenAI(openaiKey, userPrompt);
        return {
          rawText: fallback.text,
          sections: parseDailyFeedback(fallback.text),
          provider: fallback.provider,
        };
      } catch {
        throw new Error(message);
      }
    }

    throw new Error(message);
  }
};
