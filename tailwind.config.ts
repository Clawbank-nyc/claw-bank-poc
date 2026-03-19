import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        mono: ["JetBrains Mono", "Fira Code", "SF Mono", "Consolas", "Monaco", "monospace"],
      },
      colors: {
        term: {
          bg: "#0f0f1a",
          surface: "#1a1a2e",
          pane: "#2c2c3d",
          border: "#3a3a4a",
          text: "#ffffff",
          muted: "#b0b0c0",
          green: "#22c55e",
          cyan: "#58a6ff",
          amber: "#d29922",
          red: "#f85149",
          purple: "#6c47ff",
        },
        claw: {
          primary: "#0f0f1a",
          accent: "#22c55e",
          surface: "#1a1a2e",
          card: "#2a1d3c",
          text: "#ffffff",
        },
      },
    },
  },
  plugins: [],
};
export default config;
