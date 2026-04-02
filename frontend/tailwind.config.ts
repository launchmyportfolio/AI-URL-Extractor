/**
 * Tailwind theme configuration for the admin dashboard UI.
 */
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#12171f",
        mist: "#edf4f5",
        coral: "#ff7a59",
        sea: "#18a0a6",
        sand: "#f7e7ce"
      },
      boxShadow: {
        panel: "0 24px 80px rgba(18, 23, 31, 0.14)"
      }
    }
  },
  plugins: []
};

export default config;
