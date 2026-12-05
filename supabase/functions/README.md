# Edge Functions

## coach-ai

Proxy del Coach IA hacia Gemini. La app ya no lleva claves de IA.

### Pasos para activarlo (los ejecuta Andrés; requieren su cuenta de Supabase y de Google AI)

1. **Rotar la clave de Gemini.** La clave actual estuvo dentro del APK: créala de nuevo en
   https://aistudio.google.com/apikey y revoca la anterior. Haz lo mismo con la de OpenAI si existe.
2. **Aplicar migraciones** en Supabase → SQL Editor, en orden: `003_user_state_sync.sql`, `004_ai_usage.sql`.
3. **Guardar el secreto y desplegar** (Supabase CLI):
   ```bash
   supabase login
   supabase link --project-ref <tu-project-ref>
   supabase secrets set GEMINI_API_KEY=<clave-nueva>
   # opcional: supabase secrets set COACH_DAILY_LIMIT=60 GEMINI_MODEL=gemini-2.5-flash
   supabase functions deploy coach-ai
   ```
4. **Quitar del `.env`** las líneas `EXPO_PUBLIC_GEMINI_API_KEY` y `EXPO_PUBLIC_OPENAI_API_KEY`
   (y de los secretos de EAS si las pusiste allí). Cualquier variable `EXPO_PUBLIC_*` termina dentro de la app.

### Costo

Edge Functions tiene cuota gratuita en el plan Free de Supabase; el consumo de Gemini depende de tu plan
en Google AI. El límite diario por usuario (`COACH_DAILY_LIMIT`, 60 por defecto) acota el gasto.
