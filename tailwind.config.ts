import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  content: { relative: true, files: [
    "./apps/*/src/**/*.{ts,tsx,js,jsx}",
    "./packages/ui/src/**/*.{ts,tsx,js,jsx}",
    "./packages/platform-client/src/contracts/**/*.{ts,tsx}",
  ] },
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    fontFamily: {
      inter: ["Inter", "Roboto", "sans-serif"],
      montserrat: ["Montserrat", "Inter", "Roboto", "sans-serif"],
    },
    extend: {
      colors: {
        primary: {
          DEFAULT: "#8B0000",
          faint: "#B22222",
          light: "#FCECED",
        },
        background: "#FFFFFF",
        foreground: "#1a1a1a",
        popover: "#FFFFFF",
        "popover-foreground": "#1a1a1a",
        card: "#FFFFFF",
        "card-foreground": "#1a1a1a",
        accent: "#F3F4F6",
        "accent-foreground": "#1a1a1a",
        input: "#E5E7EB",
        ring: "#8B0000",
        sidebar: "#F8F8F8",
        "sidebar-active": "#FFF8F8",
        muted: "#F3F4F6",
        border: "#E5E7EB",
        "text-main": "#1a1a1a",
        "text-muted": "#555",
        label: "#8B0000",
        success: "#2EBC7A",
        warning: "#FFC107",
        destructive: "#E53E3E",
      },
      borderRadius: {
        lg: "0.75rem",
        md: "0.5rem",
        sm: "0.25rem",
      },
      fontSize: {
        "2xl": ["2rem", "2.5rem"],
      },
      boxShadow: {
        smooth: "0 4px 16px rgba(139,0,0,0.07)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "loading-bar": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(250%)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.4s ease",
        "fade-up": "fade-up 0.6s ease forwards",
        "float-slow": "float 6s ease-in-out infinite",
        "loading-bar": "loading-bar 1.2s ease-in-out infinite",
      },
    },
  },
  plugins: [animate],
} satisfies Config;
