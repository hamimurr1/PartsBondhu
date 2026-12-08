/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Premium Motorsport Palette
        midnight: {
          DEFAULT: '#14213D', // Midnight Navy
          deep: '#0E172B',
          light: '#1D2F54',
          900: '#14213D',
          800: '#1D2F54',
          950: '#0E172B',
        },
        racingred: {
          DEFAULT: '#C92A2A', // Racing Red (Controlled accent)
          hover: '#A91F1F',   // Dark Racing Red
          dark: '#A91F1F',
          light: '#FDE8E8',
          subtle: 'rgba(201, 42, 42, 0.1)',
        },
        graphitenavy: {
          DEFAULT: '#252D3A', // Graphite Navy
          light: '#323C4D',
          dark: '#1B212B',
        },
        titanium: {
          DEFAULT: '#AEBBCB', // Titanium Silver
          light: '#D3DCE6',
          dark: '#8C9BAE',
          border: 'rgba(174, 187, 203, 0.35)',
        },
        champagne: {
          DEFAULT: '#C5A46D', // Champagne Gold (sparing premium detail)
          light: '#DFCA9E',
          dark: '#A3844F',
        },
        icewhite: {
          DEFAULT: '#F3F5F8', // Ice White
          pure: '#FFFFFF',
        },
        maintext: {
          DEFAULT: '#182235', // Main readable text
          muted: '#5A667A',
          subtle: '#8C9BAE',
        },

        // Backward compatibility mappings for existing utility classes
        petrol: {
          DEFAULT: '#14213D',
          deep: '#0E172B',
          teal: '#252D3A',
          dark: '#0E172B',
          light: '#1D2F54',
        },
        copper: {
          DEFAULT: '#C92A2A',
          hover: '#A91F1F',
          light: '#FDE8E8',
          muted: '#C5A46D',
        },
        ivory: {
          DEFAULT: '#F3F5F8',
          dark: '#E2E6EE',
        },
        stone: {
          DEFAULT: '#E2E6EE',
          dark: '#AEBBCB',
          light: '#F3F5F8',
        },
        graphite: {
          DEFAULT: '#252D3A',
          light: '#323C4D',
          dark: '#1B212B',
        },
        mutedgray: '#5A667A',
        brand: {
          orange: '#C92A2A', // Racing Red
          'orange-hover': '#A91F1F',
          'orange-light': '#FDE8E8',
          copper: '#C92A2A',
          teal: '#252D3A',
          'teal-light': '#EAEFF5',
          cyan: '#AEBBCB',
          royal: '#14213D',
          navy: '#14213D',
          gold: '#C5A46D',
        },
        navy: {
          950: '#0E172B',
          900: '#14213D',
          800: '#1D2F54',
          700: '#252D3A',
          600: '#323C4D',
          500: '#5A667A',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          dark: '#14213D',
          card: '#FFFFFF',
          muted: '#F3F5F8',
          stone: '#E2E6EE',
          border: 'rgba(174, 187, 203, 0.4)',
          darkborder: 'rgba(174, 187, 203, 0.2)',
        },
        text: {
          primary: '#182235',
          secondary: '#5A667A',
          muted: '#8C9BAE',
          darktitle: '#F3F5F8',
          darkbody: '#AEBBCB',
        },
        bg: {
          light: '#F3F5F8',
          dark: '#14213D',
          stone: '#E2E6EE',
        }
      },
      fontFamily: {
        heading: ['Space Grotesk', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glow-red': '0 0 25px -4px rgba(201, 42, 42, 0.4)',
        'glow-navy': '0 0 25px -4px rgba(20, 33, 61, 0.4)',
        'card': '0 2px 10px -2px rgba(20, 33, 61, 0.05), 0 1px 3px -1px rgba(20, 33, 61, 0.03)',
        'card-hover': '0 12px 28px -6px rgba(20, 33, 61, 0.12), 0 4px 10px -2px rgba(201, 42, 42, 0.08)',
        'card-dark': '0 12px 36px -5px rgba(0, 0, 0, 0.65)',
        'panel': '0 8px 30px rgba(20, 33, 61, 0.08)',
      },
      animation: {
        'spin-slow': 'spin 20s linear infinite',
        'spin-reverse-slow': 'spin-reverse 25s linear infinite',
        'float-slow': 'float 6s ease-in-out infinite',
        'pulse-glow': 'pulse-glow 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        'spin-reverse': {
          '0%': { transform: 'rotate(360deg)' },
          '100%': { transform: 'rotate(0deg)' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '0.4' },
          '50%': { opacity: '0.9' },
        }
      }
    },
  },
  plugins: [],
}
