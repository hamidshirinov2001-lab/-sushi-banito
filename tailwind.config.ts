import type { Config } from 'tailwindcss';
const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Sushi Banito brand palette (from the logo)
        // ink = page background and surfaces, ivory = text, sushi = action colour. Their values come from CSS variables
        // (globals.css), so the same classes serve the dark and the light theme.
        ink: { DEFAULT: v('ink'), 900: v('ink-900'), 800: v('ink-800'), 700: v('ink-700'), 600: v('ink-600') },
        ivory: { DEFAULT: v('ivory'), 200: v('ivory-200'), 400: v('ivory-400') },
        sushi: { DEFAULT: v('sushi'), 300: v('sushi-300'), 600: '#DD5F12' },
        shu: { DEFAULT: '#900000', 400: '#B31212', 600: '#7A0000', 900: '#4A0000' }, // brand red
        leaf: { DEFAULT: v('leaf'), 300: '#B4E09F' }, // shiso green
        gold: { DEFAULT: '#85C868', 300: '#B4E09F' },
        wood: { DEFAULT: '#8A5A36', 300: '#B9875C' },
        kin: { DEFAULT: v('kin'), 300: '#E3C98F' }, // subtle gold details
      },
      fontFamily: {
        display: ['Montserrat', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        jp: ['"Noto Serif JP"', 'serif'],
      },
      boxShadow: { glow: 'var(--glow)' },
    },
  },
  plugins: [],
};
export default config;
