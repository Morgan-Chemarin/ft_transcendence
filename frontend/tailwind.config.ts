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
        // Shared "tavern" palette (chess game UI): text-*, bg-*, border-* (+ /opacity)
        "tavern-bg": "#1a1a1a",
        "tavern-ink": "#3d2b18",
        "tavern-edge": "#2a1a0c",
        "tavern-brown": "#3a2412",
        "tavern-black": "#1a1208",
        "tavern-divider": "#6b4e2a",
        "tavern-brass": "#6b4a25",
        "tavern-gold": "#c9a84c",
        "tavern-gold-light": "#d4b483",
        "tavern-cream": "#f4e7c9",
        parchment: "#e2d0a4",
        "parchment-dark": "#c9b27c",
        "parchment-light": "#efe3c4",
      },
    },
  },
  plugins: [],
} satisfies Config;

// ce fichier de config permet de declarer des variables utilisables dans les class tailwind 
// ex: text-primary pour mettre la couleur du texte en #0A0A0F
//  ou border-secondary-foreground pour creer une bordure #e2e8f0