/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        // Brand / Accent
        primary: { DEFAULT: '#818CF8', soft: 'rgba(82,84,225,0.18)', hover: '#A5B4FC' },
        accent: { DEFAULT: '#38BDF8', soft: 'rgba(56,189,248,0.15)' },
        // Functional
        success: { DEFAULT: '#34D399', soft: 'rgba(52,211,153,0.15)', bg: '#064E3B' },
        warning: { DEFAULT: '#FBBF24', soft: 'rgba(251,191,36,0.15)', bg: '#451A03' },
        danger: { DEFAULT: '#F4726B', soft: 'rgba(244,114,107,0.15)', bg: '#450A0A' },
        info: { DEFAULT: '#38BDF8', soft: 'rgba(56,189,248,0.15)', bg: '#082F49' },
        // Surfaces
        surface: { base: '#0B0C0F', 1: '#15171E', 2: '#1C1E26', 3: '#232530' },
        // Text
        'text-primary': '#F1F5F9',
        'text-secondary': '#94A3B8',
        'text-tertiary': '#64748B',
        'text-inverse': '#0F172A',
        // Border
        'border-subtle': 'rgba(255,255,255,0.06)',
        'border-default': 'rgba(255,255,255,0.10)',
        'border-strong': 'rgba(255,255,255,0.18)',
      }
    },
  },
  plugins: [],
};
