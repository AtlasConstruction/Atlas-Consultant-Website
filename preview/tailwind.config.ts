import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "#1E3A8A",
          secondary: "#3B82F6",
          accent: "#60A5FA",
          surface: "#FFFFFF",
          muted: "#F8FAFC",
          text: "#1E293B",
          subtle: "#475569",
          border: "#E2E8F0",
          success: "#16A34A",
          warning: "#F59E0B"
        },
        navy: {
          50: "#F8FAFC",
          100: "#E2E8F0",
          200: "#CBD5E1",
          500: "#64748B",
          600: "#475569",
          700: "#475569",
          800: "#334155",
          900: "#1E3A8A",
          950: "#1E293B"
        },
        gold: {
          100: "#DBEAFE",
          300: "#BFDBFE",
          500: "#1E3A8A",
          700: "#2563EB"
        }
      },
      boxShadow: {
        premium: "0 24px 70px rgba(30, 58, 138, 0.14)"
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "Arial", "sans-serif"]
      }
    }
  },
  plugins: []
};

export default config;
