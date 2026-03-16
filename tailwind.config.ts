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
          bg: "#0d1117",
          surface: "#161b22",
          pane: "#21262d",
          border: "#30363d",
          text: "#e6edf3",
          muted: "#8b949e",
          green: "#3fb950",
          cyan: "#58a6ff",
          amber: "#d29922",
          red: "#f85149",
          purple: "#bc8cff",
        },
        claw: {
          primary: "#0d1117",
          accent: "#3fb950",
          surface: "#161b22",
          card: "#21262d",
          text: "#e6edf3",
        },
      },
    },
  },
  plugins: [],
};
export default config;
