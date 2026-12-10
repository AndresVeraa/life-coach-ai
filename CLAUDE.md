# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Commands

### Development
- `npm start`: Start the Expo development server
- `npm run android`: Run the app on an Android emulator or connected device
- `npm run ios`: Run the app on an iOS simulator or connected device
- `npm run web`: Run the app in the browser
- `npm run prebuild`: Generate native project directories (ios/ and android/)
- `npm run prebuild:clean`: Regenerate native project directories from scratch

### EAS Build & Distribution
- **Setup**: `eas login` → `eas init`
- **Development Builds** (useful for testing with dev client):
  - `npm run build:dev`: `eas build --profile development`
  - `npm run build:dev:android`: `eas build --platform android --profile development`
  - `npm run build:dev:ios`: `eas build --platform ios --profile development`
- **Preview Builds**:
  - **Android Preview (APK)**: `npm run build:android:preview`
  - **iOS Preview (IPA)**: `npm run build:ios:preview`
- **Production Builds**:
  - **Android Production (AAB)**: `npm run build:android:prod`
  - **iOS Production (IPA)**: `npm run build:ios:prod`
- **Submit to Store**: `npm run submit:android` | `npm run submit:ios`
- **OTA Updates**: `npm run update:preview` | `npm run update:production`
- **Credentials**: `npm run credentials:android` | `npm run credentials:ios`

## Environment Variables

All variables must be prefixed with `EXPO_PUBLIC_` to be accessible in the client. Configure these in `.env` and in the Expo Dashboard (Secrets).

- `EXPO_PUBLIC_SUPABASE_URL`: Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: Supabase anonymous key
- AI keys are NOT client variables: anything prefixed `EXPO_PUBLIC_` ships inside the app bundle. The Gemini key lives only as a Supabase secret used by the Edge Function `supabase/functions/coach-ai` (`supabase secrets set GEMINI_API_KEY=...`).
- `EXPO_PUBLIC_DEBUG_MODE`: Set to `true` for enhanced logging
- `EXPO_PUBLIC_EAS_PROJECT_ID`: Expo Application Services project ID (required for EAS builds)

## Architecture & Structure

### High-Level Architecture
The project is a React Native application built with Expo, utilizing a feature-based architecture to encapsulate domain logic. State management is handled via Zustand (both global and feature-local). Styling uses NativeWind (Tailwind CSS for React Native) with a centralized design token system. The project uses the Expo router (app directory) for screen-based navigation, supplemented by custom navigators in `src/navigation/`.

### Directory Structure
- `src/features/`: Core domain logic divided by feature (e.g., `auth`, `tasks`, `coach`, `health`, `agenda`, `analytics`, `audit`, `home`). Each feature contains:
  - UI components specific to the feature
  - A `.store.ts` file with Zustand state management for that feature
  - Feature-specific hooks, utilities, and types
  - Example: `src/features/coach/coach.store.ts` manages coaching conversation state; `coachTools.ts` holds the Coach's tools and undo
- `src/services/`: Infrastructure and external API integrations:
  - `src/services/db/`: Supabase client initialization and database operations (queries, mutations, real-time subscriptions)
  - `src/services/sync/`: Background sync logic and queue management
  - `src/services/analytics/`: Analytics computation, insights, and pattern detection
  - `src/services/background/`: Background task execution (e.g., sync, notifications)
  - `src/services/notifications/`: Push notification handling and scheduling
  - `src/services/deviceUsage/`: Logic for tracking device activity, distractions, and usage patterns
  - `src/services/api/`: `geminiService.ts`, the Coach client: it builds the prompt, calls the Supabase Edge Function `coach-ai` with the user's token and parses tool calls (`parseToolCalls`)
- `src/screens/`: Top-level page components that assemble features and services into full screens (e.g., `coach.tsx`, `index.tsx` for Hoy). Alternatively, screens can be placed in `src/app/` for Expo router-based navigation.
- `src/app/`: Expo router-based navigation (file-based routing). Each file under this directory represents a screen route.
- `src/components/`: Shared, reusable UI components used across features (buttons, inputs, modals, etc.)
- `src/shared/`: Cross-cutting concerns used throughout the app:
  - `src/shared/context/`: React context providers (e.g., AppContext)
  - `src/shared/hooks/`: Custom hooks (e.g., useAsync, useNetworkStatus, useNotifications)
  - `src/shared/ui/`: Reusable UI components (e.g., ScreenWrapper)
- `src/store/`: Global state management using Zustand (for cross-feature state like user session, theme preferences, etc.). Contains individual store files (e.g., `schedule.store.ts`, `useTasksStore.ts`).
- `src/theme/` & `global.css`: Styling configuration using Tailwind CSS via NativeWind. Design tokens are defined in `src/theme/tokens.ts` with dark/light mode support and semantic color usage.
- `src/types/`: Shared TypeScript types and interfaces (e.g., `src/types/index.ts`, `src/types/nativewind.d.ts`).
- `src/navigation/`: Custom navigation containers using `@react-navigation` (stack, tab, etc.) for non-router-based flows.

### Key Technical Decisions
- **State Management**: Uses Zustand for lightweight, scalable state handling. Feature-specific stores in `src/features/*/*.store.ts` and global store in `src/store/`.
- **Styling**: NativeWind (Tailwind CSS for React Native) for consistent and rapid UI development. Custom design tokens in `src/theme/tokens.ts` provide semantic colors (brand, success, warning, danger, info) and grayscale shades.
- **Backend**: Supabase for authentication (email/password, social), database (PostgreSQL), real-time capabilities, and file storage.
- **AI Integration (Coach)**: `geminiService.ts` sends the conversation to the Edge Function `supabase/functions/coach-ai`, which holds the Gemini key as a server secret. The prompt includes a short summary of the user's day (`src/features/coach/coachContext.ts`: agenda, free hours, pending steps with their ids). The Coach acts only through structured tool calls (```json blocks, one action or a list) defined in `src/features/coach/coachTools.ts`: `add_goal` (a Meta with its first Pasos; the first one goes to today), `add_step`, `schedule_step` (move a pending Paso into a free hour), `add_routine` and `add_commitment`. Each executed action returns an `ActionResult` with `entityType`, `entityId`, `date` (and `previous` for a move), which the chat renders as a card with "Ver en Hoy →"/"Ver en Metas →" and "Deshacer" (`undoAction`). There is no tag-based response parsing.
- **Responsiveness & Theme**: UI components use flexible layouts, responsive grids, and touch target sizing (≥48dp). Colors are sourced exclusively from the token system to allow easy theming changes.
- **Routing**: Hybrid approach using Expo router (`src/app/`) for primary navigation and custom navigators (`src/navigation/`) for complex flows (e.g., auth stack, modal presentation).

## Troubleshooting

- **Missing Credentials**: Run `eas credentials --platform [android|ios]`.
- **iOS Device Not Registered**: Run `eas device:create` and rebuild the preview.
- **Build Failures**: Check logs at [expo.dev](https://expo.dev) → Builds.
- **EAS Project ID Error**: Re-initialize with `eas init --id <PROJECT_ID>`.
- **Expo Go Android Update Errors**: If seeing `Failed to download remote update`, try:
  1. Uninstall Expo Go from device
  2. Verify Windows Firewall allows inbound connections on port 19000 (Expo dev server)
  3. Confirm device and computer are on same network
  4. Clear Metro cache: `npm start -c`
  5. Reinstall Expo Go and connect manually via `exp://[IP]:19000`
- **Theme / Color Issues**: Verify `src/theme/tokens.ts` exports are correct (`export { darkColors as colors };`) for Metro compatibility. Always import via `import { colors } from '@/theme/tokens'`.
- **AI Service Errors**: The Gemini key is a Supabase secret (`supabase secrets set GEMINI_API_KEY=...`), never a client variable. Check that the `coach-ai` function is deployed and that the tool-call JSON in the prompt matches what `executeToolCall` in `coachTools.ts` expects.
- **Type Errors**: Run `npx tsc --noEmit` to check for TypeScript issues.
- **Linting / Formatting**: Not yet configured; consider adding ESLint and Prettier (see Code Quality section).

## Code Quality

- The project currently does not have configured linting or formatting tools. Recommend adding:
  - ESLint: `npm install --save-dev eslint @typescript-eslint/parser @typescript-eslint/eslint-plugin`
  - Prettier: `npm install --save-dev prettier eslint-config-prettier eslint-plugin-prettier`
  - Then add scripts to `package.json`:
    ```json
    "lint": "eslint . --ext .ts,.tsx",
    "format": "prettier --write ."
    ```
- Type checking is available via TypeScript; run `npx tsc --noEmit` to check for type errors.
- Consider adding a `prepare` hook for husky + lint-staged if desired.

## Testing

- Run `npm test` (Jest, preset `jest-expo`). Tests live in `src/**/__tests__/*.test.ts`.
- Tests run with `TZ=America/Bogota` (`jest.global-setup.js`); `jest.setup.js` mocks AsyncStorage and expo-crypto.
- Dates: always use `src/shared/utils/date.ts` (local `YYYY-MM-DD` keys). Never `toISOString()` for a day or `new Date('YYYY-MM-DD')` (UTC → wrong day in UTC-5).
- IDs: always `newId()` from `src/shared/utils/id.ts` (UUID), never `Date.now()`.
- End-to-end testing can be performed with Detox (if configured).
- Example test structure: `src/features/tasks/__tests__/tasks.store.test.ts` for Zustand store logic.

## Development Tips

- To clear Expo cache and start fresh: `expo start -c`.
- To run the app on a physical device, ensure the device is on the same network and use the Expo Go app or a custom dev client.
- For debugging, use `expo start` and press `d` in the terminal to open the dev menu, or use React Native Debugger.
- When modifying native code (e.g., adding new native modules), run `expo prebuild` to regenerate the native project folders (`ios/` and `android/`).
- When working with theme tokens, remember that `src/theme/tokens.ts` exports `colors` as `{ darkColors as colors }` for Metro compatibility. Always import via `import { colors } from '@/theme/tokens'`.
- Feature modules typically follow this pattern:
  - `feature-name.feature.store.ts`: Zustand store for state management
  - `feature-name.feature.types.ts`: TypeScript types (if needed)
  - Hooks and utils as needed within the feature directory
- When changing the Coach prompt or adding a tool, update the tool-call JSON in `getSystemPrompt` (`geminiService.ts`) and the matching `case` in `executeToolCall` (`coachTools.ts`) together, return `entityType`/`entityId` for anything the tool creates, and teach `undoAction` how to revert it.
- For responsive design, use `flex`, `flexWrap`, `gap`, and avoid fixed dimensions where possible. Use `Pressable` or `TouchableOpacity` with adequate hit padding.
- To check for breaking changes in dependencies, run `npm outdated` periodically.
- Keep component files small and focused; extract complex logic into custom hooks or utils.