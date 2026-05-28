import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0e0d0c",
        bg2: "#161512",
        bg3: "#1e1c19",
        card: "#242220",
        border: "rgba(255,255,255,0.08)",
        text: "#f0ede8",
        muted: "#8a8680",
        accent: "#e8b97a",
        accent2: "#d4785a",
        pink: "#e87b9a",
        teal: "#5db8a8",
      },
      fontFamily: {
        serif: ["DM Serif Display", "serif"],
        sans: ["DM Sans", "sans-serif"],
      },
      borderColor: {
        DEFAULT: "rgba(255,255,255,0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
