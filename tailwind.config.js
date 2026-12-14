import animate from "tailwindcss-animate";
const colors = Object.fromEntries(
  "background foreground primary secondary card muted destructive accent popover border input ring success warning"
    .split(" ")
    .flatMap((k) =>
      [k, k + "-foreground"].map((name) => [
        name,
        "hsl(var(--" + name + ") / <alpha-value>)",
      ]),
    ),
);
export default {
  content: ["./src/**/*.{jsx,js}"],
  theme: {
    extend: {
      colors,
      fontFamily: {
        body: ["Inter", "sans-serif"],
        display: ["Fraunces", "serif"],
      },
    },
  },
  plugins: [animate],
};
