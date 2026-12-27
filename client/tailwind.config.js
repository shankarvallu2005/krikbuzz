/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Core modern sports platform tokens
        canvas: '#F3F4F6',
        card: '#FFFFFF',
        ink: '#0F172A',
        muted: '#64748B',
        brand: '#059669',
        'hero-start': '#0B1220',
        'hero-end': '#112236',
        // Semantic cricket tones
        score: '#059669',
        boundary: '#2563EB',
        wicket: '#DC2626',
        ai: '#EA580C',
        momentum: '#7C3AED',
        pressure: '#D97706',
        buzz: '#EAB308',
        navy: '#0B1220',
        surface: '#111827',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
      },
      borderRadius: {
        card: '16px',
      },
    },
  },
  plugins: [],
};
