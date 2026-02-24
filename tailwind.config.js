/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        pixel: ['"Press Start 2P"', 'monospace'],
      },
      colors: {
        retro: {
          bg: '#111827',
          panel: '#1f2937',
          accent: '#fbbf24',
          accent2: '#6366f1',
          danger: '#ef4444',
        },
      },
      boxShadow: {
        pixel: '0 0 0 2px #fff, 0 0 0 4px #fbbf24',
      },
      animation: {
        bounceGlow: 'bounceGlow 1s ease-in-out',
        fadeIn: 'fadeIn 0.4s ease-out',
      },
      keyframes: {
        bounceGlow: {
          '0%, 100%': { transform: 'translateY(0)', filter: 'drop-shadow(0 0 4px #fbbf24)' },
          '50%': { transform: 'translateY(-6px)', filter: 'drop-shadow(0 0 10px #fbbf24)' },
        },
        fadeIn: {
          '0%': { opacity: 0, transform: 'translateY(-4px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
