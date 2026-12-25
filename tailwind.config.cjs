/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,html}',
  ],
  theme: {
    extend: {
      boxShadow: {
        panel: '0 20px 50px -12px rgba(15, 23, 42, 0.25), 0 0 0 1px rgba(148, 163, 184, 0.25)',
        ball: '0 10px 25px -5px rgba(14, 116, 144, 0.45), 0 0 0 2px rgba(255, 255, 255, 0.9)',
      },
    },
  },
  plugins: [],
};
