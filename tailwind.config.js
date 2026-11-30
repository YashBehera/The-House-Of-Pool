/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        apple: {
          bg: "#f5f5f7",
          card: "#ffffff",
          subtle: "#fbfbfd",
          text: "#1d1d1f",
          secondary: "#86868b",
          tertiary: "#a1a1a6",
          border: "rgba(0, 0, 0, 0.08)",
          blue: "#0071e3",
          blueHover: "#0077ed",
          green: "#34c759",
          red: "#ff3b30",
          orange: "#ff9500",
          purple: "#af52de",
          grayFill: "#e8e8ed",
          darkBg: "#161617",
          darkCard: "#1d1d1f",
        },
        hopDark: "#1d1d1f",
        brand: {
          50: "#f5f5f7",
          100: "#e8e8ed",
          200: "#d2d2d7",
          300: "#b0b0b6",
          400: "#86868b",
          500: "#0071e3",
          600: "#0071e3",
          700: "#005bb5",
          800: "#00478f",
          900: "#1d1d1f",
          950: "#000000",
        },
      },
      fontFamily: {
        sans: [
          'Urbanist',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"SF Pro Display"',
          'Inter',
          'sans-serif',
        ],
      },
      boxShadow: {
        'apple-card': '0 2px 10px rgba(0, 0, 0, 0.04)',
        'apple-hover': '0 8px 24px rgba(0, 0, 0, 0.08)',
        'apple-modal': '0 24px 60px rgba(0, 0, 0, 0.15)',
      },
      borderRadius: {
        'apple': '18px',
        'apple-lg': '22px',
      },
    },
  },
  plugins: [],
}
