import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#4B9CF5',  // vivid blue
          dark:    '#2B7CE0',
          light:   '#74B5FF',
        },
        tan: {
          DEFAULT: '#D4A844',  // rich gold-tan
          light:   '#E8C878',
          dark:    '#A87C24',
        },
        surface: {
          DEFAULT: '#0A0A0A',  // deep background
          raised:  '#141414',  // cards, nav
          card:    '#1C1C1C',  // elevated card
          border:  '#2C2C2C',  // dividers
        },
        text: {
          primary:   '#F0F0F0',
          secondary: '#787878',
          accent:    '#4B9CF5',
        },
        // Tab string colors (muted, easier on the eyes)
        string: {
          1: '#F59E0B',
          2: '#10B981',
          3: '#4B9CF5',
          4: '#A78BFA',
          5: '#F87171',
          6: '#9CA3AF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
        tab: ['"JetBrains Mono"', '"Fira Code"', '"Courier New"', 'monospace'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      spacing: {
        'safe-bottom': 'env(safe-area-inset-bottom)',
        'safe-top': 'env(safe-area-inset-top)',
      },
    },
  },
  plugins: [],
} satisfies Config
