/* eslint-disable @typescript-eslint/no-require-imports */
// Bacon tokens come from the design system (design v2). Change them there, not here.
module.exports = {
  presets: [require("../design-system/v2/tailwind.preset.js")],
  theme: {
    extend: {
      // Touch-sized controls on phones; components step down to 40 px on desktop with lg:min-h-10.
      minHeight: { control: "44px" },
      // The primary button's hover: one step lighter than ink.
      colors: { "ink-hover": "#2a2a2a" },
      // Only for code snippets such as scopes and file paths, never for UI text.
      fontFamily: { mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"] },
    },
  },
};
