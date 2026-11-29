import plugin from 'tailwindcss/plugin';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [
    // pointer-coarse: → écrans tactiles (cibles de 44 px)
    plugin(({ addVariant }) => addVariant('pointer-coarse', '@media (pointer: coarse)')),
  ],
}
