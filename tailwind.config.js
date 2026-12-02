/** @type {import('tailwindcss').Config} */
const colors = require('tailwindcss/colors');
const plugin = require('tailwindcss/plugin');

/* =========================================================
   LIGHT / DARK THEME — centralized palette remap.
   Surface, text and border utilities (bg-white, bg-slate-50, text-slate-900,
   border-slate-200, bg-indigo-50, text-emerald-700 …) resolve through CSS
   variables: `:root` holds the stock Tailwind values (light mode is
   unchanged) and `.dark:root` holds the dark equivalents. NativeWind switches
   them via colorScheme.set() (see src/hooks/use-app-theme.ts), so every
   screen follows the theme without per-screen `dark:` classes.
   Solid accents (bg-indigo-600 buttons, gradients, text-white) are untouched.
   Translucent white overlays on the dark gradient headers use `bg-glass/NN`.
========================================================= */
const NEUTRALS = ['slate', 'gray'];
const ACCENTS = [
  'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan',
  'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose',
];
// utility → { light shade: dark shade }
const DARK_SHADES = {
  bg: {
    neutral: { 50: 950, 100: 800, 200: 700, 300: 600 },
    accent: { 50: 950, 100: 900, 200: 800, 300: 700 },
  },
  text: {
    neutral: { 500: 400, 600: 300, 700: 200, 800: 100, 900: 50, 950: 50 },
    accent: { 600: 400, 700: 300, 800: 200, 900: 100, 950: 50 },
  },
  border: {
    neutral: { 100: 800, 200: 700, 300: 600 },
    accent: { 100: 900, 200: 800, 300: 700 },
  },
};

const rgb = (hex) => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ');
};
const ref = (name) => `rgb(var(--${name}) / <alpha-value>)`;

const lightVars = { '--bg-white': rgb('#ffffff') };
const darkVars = { '--bg-white': rgb(colors.slate[900]) };
const themed = { bg: { white: ref('bg-white') }, text: {}, border: {} };

for (const util of Object.keys(DARK_SHADES)) {
  for (const [group, names] of [['neutral', NEUTRALS], ['accent', ACCENTS]]) {
    for (const name of names) {
      themed[util][name] = {};
      for (const [shade, darkShade] of Object.entries(DARK_SHADES[util][group])) {
        const v = `${util}-${name}-${shade}`;
        themed[util][name][shade] = ref(v);
        lightVars[`--${v}`] = rgb(colors[name][shade]);
        darkVars[`--${v}`] = rgb(colors[name][darkShade]);
      }
    }
  }
}

module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brand: {
          indigo: '#4f46e5',
          purple: '#9333ea',
          slate: '#020617',
        },
        // Always-white translucent overlays (glass chips on dark gradient headers)
        glass: '#ffffff',
      },
      backgroundColor: themed.bg,
      textColor: themed.text,
      borderColor: themed.border,
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({ ':root': lightVars, '.dark:root': darkVars });
    }),
  ],
};
