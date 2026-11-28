import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      screens: {
        xs: "380px",
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        diner: {
          cream: {
            50: "#FFFDF9",
            100: "#FDF8F0", // Base warm cream
            200: "#F5EEDB",
            300: "#EFE3D3", // Warm cream border
            400: "#E0D0BC",
          },
          burgundy: {
            50: "#FDF2F2",
            100: "#FCE7E7",
            500: "#B91C1C", // Retro diner red
            600: "#8B1E1E", // Core brand burgundy
            700: "#721818",
            800: "#5A1212",
            900: "#3D0C0C",
          },
          espresso: {
            50: "#F7F5F4",
            100: "#ECE7E5",
            300: "#A89A95",
            500: "#7A6A65", // Muted text
            700: "#4A3B37",
            800: "#2A1A17", // Primary text
            900: "#1A0F0D", // Deep espresso
          },
          mustard: {
            400: "#F59E0B",
            500: "#D97706", // Diner mustard accent
            600: "#B45309",
          },
          pickle: {
            500: "#15803D", // Veg / fresh indicator
            600: "#166534",
          },
        },
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
      },
      fontFamily: {
        script: ["var(--font-script)", "Pacifico", "cursive"],
        serif: [
          "var(--font-serif)",
          "Playfair Display",
          "Georgia",
          "Cambria",
          "Times New Roman",
          "serif",
        ],
        sans: [
          "var(--font-sans)",
          "Plus Jakarta Sans",
          "Inter",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        diner: "0 4px 14px 0 rgba(42, 26, 23, 0.08)",
        "diner-sm": "0 2px 6px 0 rgba(42, 26, 23, 0.05)",
        "diner-lg": "0 10px 25px -3px rgba(42, 26, 23, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;

