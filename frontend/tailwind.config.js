/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#F8F5EF',
        navy: {
          DEFAULT: '#14233C',
          light: '#223656',
          dark: '#0D1728',
        },
        slatebg: '#4B5F78',
        gold: {
          DEFAULT: '#B08D57',
          light: '#C9A875',
          dark: '#8C6D3F',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['Fraunces', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
