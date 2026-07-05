import type { Config } from "tailwindcss";

export default {
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx,js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#0A0A0F",
        "primary-foreground": "#7F77DD",
        secondary: "#111118",
        "secondary-foreground": "#e2e8f0",
      },
    },
  },
  plugins: [],
} satisfies Config;