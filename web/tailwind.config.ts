import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        sand: {
          50: '#F7FAFF',
          100: '#EBF0FA',
          200: '#DFE7F5',
          300: '#CFD9EC',
        },
        tealbrand: {
          50: '#EEF5FF',
          100: '#D9E8FF',
          200: '#B5D2FF',
          500: '#1E7BFF',
          600: '#2563EB',
          700: '#1D4ED8',
          800: '#1E3A8A',
          900: '#0F1F4B',
        },
        ochre: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          500: '#D97706',
          600: '#B45309',
          700: '#92400E',
        },
        ink: {
          900: '#0B1228',
          700: '#2D3A59',
          500: '#5C6B89',
          400: '#8A98B5',
        },
      },
      fontFamily: {
        sans: ['Segoe UI', 'IBM Plex Sans Arabic', 'Noto Sans Arabic', 'Geeza Pro', 'Tahoma', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
