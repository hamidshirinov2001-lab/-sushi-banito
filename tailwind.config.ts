import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Sushi Banito brand palette (from the logo)
        ink: { DEFAULT: '#141516', 900: '#0d0e0f', 800: '#1b1d20', 700: '#24262A', 600: '#30333a' }, // nori
        ivory: { DEFAULT: '#FFFFFF', 200: '#F1ECE6', 400: '#B9B4AE' },
        sushi: { DEFAULT: '#F67626', 300: '#FFA266', 600: '#DD5F12' }, // orange
        shu: { DEFAULT: '#900000', 400: '#B31212', 600: '#7A0000', 900: '#4A0000' }, // brand red
        leaf: { DEFAULT: '#85C868', 300: '#B4E09F' }, // shiso green
        gold: { DEFAULT: '#85C868', 300: '#B4E09F' },
        wood: { DEFAULT: '#8A5A36', 300: '#B9875C' },
        kin: { DEFAULT: '#C9A35B', 300: '#E3C98F' }, // subtle gold details
      },
      fontFamily: {
        display: ['Montserrat', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        jp: ['"Noto Serif JP"', 'serif'],
      },
      boxShadow: { glow: '0 0 40px -8px rgba(246,118,38,.55)' },
    },
  },
  plugins: [],
};
export default config;
