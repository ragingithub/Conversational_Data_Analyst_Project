/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce6f4',
          200: '#bed0eb',
          300: '#93b2de',
          400: '#608bcd',
          500: '#3b6ab8',
          600: '#2a5199',
          700: '#22417c',
          800: '#1e3766',
          900: '#162747',
          950: '#0d182e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
