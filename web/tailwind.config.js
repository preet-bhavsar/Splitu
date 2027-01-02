/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: '#0B0B0D',
        card: '#171719',
        surface: '#222225',
        line: '#303034',
        brand: {
          DEFAULT: '#FF7A00',
          hover: '#FF8C1A',
          active: '#E56E00',
          soft: 'rgba(255, 122, 0, 0.14)',
        },
        danger: {
          DEFAULT: '#F04438',
          hover: '#D92D20',
          soft: 'rgba(240, 68, 56, 0.14)',
        },
        success: {
          DEFAULT: '#22C55E',
          soft: 'rgba(34, 197, 94, 0.14)',
        },
        ink: {
          DEFAULT: '#FFFFFF',
          muted: '#A1A1AA',
          subtle: '#71717A',
        },
      },
      boxShadow: {
        card: '0 1px 0 0 rgba(255, 255, 255, 0.03) inset, 0 8px 28px -12px rgba(0, 0, 0, 0.65)',
        elevated: '0 18px 44px -14px rgba(0, 0, 0, 0.85)',
        glow: '0 8px 24px -8px rgba(255, 122, 0, 0.45)',
      },
      borderRadius: {
        card: '18px',
      },
    },
  },
  plugins: [],
};
