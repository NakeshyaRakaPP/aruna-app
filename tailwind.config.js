/** @type {import('tailwindcss').Config} */
module.exports = {
  // NOTE: Update this to include the paths to all files that contain Nativewind classes.
  content: [
      "./src/app/**/*.{js,jsx,ts,tsx}",
      "./src/components/**/*.{js,jsx,ts,tsx}"
    ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        aruna: {
          bg: "#0B1220",
          card: "#1E293B",
          teal: "#2DD4BF",
          mint: "#5EEAD4",
          gold: "#FACC15",
          cream: "#FFF6E5",
        },
      },
    },
  },
  plugins: [],
}
