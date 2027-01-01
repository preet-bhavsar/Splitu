/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        emerald: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
          900: '#064E3B',
        },
        surface: {
          light: '#FFFFFF',
          dark: '#18181B',
        },
        canvas: {
          light: '#F8FAFC',
          dark: '#09090B',
        },
      },
      borderRadius: {
        card: '18px',
      },
    },
  },
  plugins: [],
};
