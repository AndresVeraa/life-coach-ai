# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Commands

### Development
- `npm start`: Start the Expo development server
- `npm run android`: Run the app on an Android emulator or connected device
- `npm run ios`: Run the app on an iOS simulator or connected device
- `npm run web`: Run the app in the browser

### EAS Build & Distribution
- **Setup**: `eas login` → `eas init`
- **Android Preview (APK)**: `npm run build:android:preview`
- **iOS Preview (IPA)**: `npm run build:ios:preview`
- **Android Production (AAB)**: `npm run build:android:prod`
- **iOS Production (IPA)**: `npm run build:ios:prod`
- **Submit to Store**: `npm run submit:android` | `npm run submit:ios`
- **OTA Updates**: `npm run update:preview` | `npm run update:production`
- **Credentials**: `npm run credentials:android` | `npm run credentials:ios`

## Environment Variables

All variables must be prefixed with `EXPO_PUBLIC_` to be accessible in the client. Configure these in `.env` and in the Expo Dashboard (Secrets).

- `EXPO_PUBLIC_SUPABASE_URL`: Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: Supabase anonymous key
- `EXPO_PUBLIC_GEMINI_API_KEY`: Google Gemini API Key (Primary AI)
- `EXPO_PUBLIC_OPENAI_API_KEY`: OpenAI API Key (Fallback AI)
- `EXPO_PUBLIC_DEBUG_MODE`: Set to `true` for enhanced logging

## Architecture & Structure

### High-Level Architecture
The project is a React Native application built with Expo, utilizing a feature-based architecture to encapsulate domain logic.

### Directory Structure
- `src/features/`: Core domain logic divided by feature (e.g., `auth`, `tasks`, `coach`, `health`, `agenda`, `analytics`, `audit`). Each feature contains its own components and state management.
- `src/navigation/`: Centralized routing logic using `@react-navigation`.
- `src/services/`: Infrastructure and external API integrations:
  - `src/services/db/`: Supabase client and database operations.
  - `src/services/aiService.ts`: Centralized AI logic for coaching feedback.
  - `src/services/deviceUsage/`: Logic for tracking device activity and distractions.
- `src/store/`: Global state management using Zustand.
- `src/screens/`: Top-level page components.
- `src/components/`: Shared, reusable UI components.
- `src/theme/` & `global.css`: Styling configuration using Tailwind CSS via NativeWind.

### Key Technical Decisions
- **State Management**: Uses Zustand for lightweight, scalable state handling.
- **Styling**: NativeWind (Tailwind CSS for React Native) for consistent and rapid UI development.
- **Backend**: Supabase for authentication, database, and real-time capabilities.
- **AI Integration**: `aiService.ts` implements a multi-provider fallback strategy (Gemini → OpenAI). It uses a specific tag-based parsing system (`<DIAGNOSTICO>`, `<RETO_24H>`, `<LIBRO_RECOMENDADO>`) to ensure structured responses from LLMs.

## Troubleshooting

- **Missing Credentials**: Run `eas credentials --platform [android|ios]`.
- **iOS Device Not Registered**: Run `eas device:create` and rebuild the preview.
- **Build Failures**: Check logs at [expo.dev](https://expo.dev) → Builds.
- **EAS Project ID Error**: Re-initialize with `eas init --id <PROJECT_ID>`.

## Code Quality

- The project currently does not have configured linting or formatting tools. You can add ESLint and Prettier by installing the necessary packages and adding scripts to `package.json`.
- Type checking is available via TypeScript; run `npx tsc --noEmit` to check for type errors.
- Consider adding a `lint` script (e.g., `"lint": "eslint . --ext .ts,.tsx"`) and a `format` script (e.g., `"format": "prettier --write ."`).

## Testing

- Automated tests are not yet configured in this repository. When tests are added, they can be run using Jest (the default testing framework for Expo) with the command `npm test` or `expo test`.
- Unit tests should be placed alongside the files they test or in a `__tests__` directory.
- End-to-end testing can be performed with Detox (if configured).

## Development Tips

- To clear Expo cache and start fresh: `expo start -c`.
- To run the app on a physical device, ensure the device is on the same network and use the Expo Go app or a custom dev client.
- For debugging, use `expo start` and press `d` in the terminal to open the dev menu, or use React Native Debugger.
- When modifying native code, run `expo prebuild` to regenerate the native project folders (`ios/` and `android/`).
