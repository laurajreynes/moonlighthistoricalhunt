/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Same palette and type as the Moonlight guest page (moonlightescape.vercel.app)
      colors: {
        night: "#0f1d22",
        forest: "#1d2f20",
        moss: "#283d2d",
        mosshi: "#314a37",
        cream: "#efe9d8",
        creamdim: "#b5b8a3",
        paper: "#f7f5ef",
        ink: "#1f3023",
        inkdim: "#5a6b5d",
        gold: "#dabb6d",
        golddeep: "#c9a24e",
        pasture: "#a3c28b",
        line: "rgba(239,233,216,0.13)",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "Times New Roman", "serif"],
        body: ["var(--font-body)", "-apple-system", "Segoe UI", "system-ui", "sans-serif"],
      },
      keyframes: {
        rise: {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "none" },
        },
        twinkle: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.3" },
        },
        beacon: {
          "0%": { transform: "scale(1)", opacity: "0.7" },
          "100%": { transform: "scale(1.9)", opacity: "0" },
        },
      },
      animation: {
        rise: "rise .5s cubic-bezier(.2,.7,.2,1) both",
        twinkle: "twinkle 2.6s ease-in-out infinite",
        beacon: "beacon 1.8s ease-out infinite",
      },
    },
  },
  plugins: [],
};
