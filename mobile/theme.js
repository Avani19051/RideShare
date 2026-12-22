// Design tokens. Change a colour, font or radius here and it changes everywhere.
export const C = {
  ink: "#1F2126",      // top bar, headings, secondary buttons
  text: "#2B2F37",
  slate: "#58616F",    // supporting text
  line: "#D9DEE6",
  panel: "#F1F3F7",
  paper: "#FFFFFF",
  green: "#0B7F3C",    // the one action colour
  greenSoft: "#DFF3E6",
  red: "#D12F3A",      // the RideShare jeep, and destructive actions
  redSoft: "#FCEBEC",
  plum: "#8A2C6A",     // women-only
  plumSoft: "#F8E6F1",
};

// Opening animation and login page: the launch film's colours
export const BRAND = {
  red: "#8F181B",
  deep: "#620000",
  pin: "#5C0505",
  dot: "#E87508",
  peach: "#FBD3B6",
  cream: "#FFF7EF",
  map: "#F2EDE6",
  mapLine: "#DED2C4",
};

// Light weights are for large city names, bold for actions.
export const F = {
  poster: "Anton_400Regular",   // the giant place name behind the jeep
  light: "RedHatDisplay_300Light",
  display: "RedHatDisplay_500Medium",
  displayBold: "RedHatDisplay_700Bold",
  body: "RedHatText_400Regular",
  medium: "RedHatText_500Medium",
  bold: "RedHatText_600SemiBold",
};

export const R = { button: 4, field: 6, panel: 16 };
export const WIDE = 900;      // px: from here on, use the desktop layout
export const MAX = 1120;

// A ride is drawn under the sky it leaves in.
export const SKY = {
  dawn:  { sky: ["#6F86C9", "#F3A9A0", "#FFD9A3"], orb: "#FFF1CF", orbX: 0.72, orbY: 0.52, field: "#7A8F4E", far: "#A9A06F", tree: "#43572F", road: "#4A4A55", text: "#1F2126" },
  day:   { sky: ["#5FB2E8", "#A9D8F2", "#E6F4F6"], orb: "#FFFBE6", orbX: 0.82, orbY: 0.2,  field: "#8DB255", far: "#B7CB7C", tree: "#3F6B34", road: "#565A64", text: "#1F2126" },
  dusk:  { sky: ["#E4572E", "#F58A3C", "#FFC861"], orb: "#FFE9A8", orbX: 0.68, orbY: 0.5,  field: "#8A6A2F", far: "#C98A3C", tree: "#4A3520", road: "#3E3A42", text: "#1F2126" },
  night: { sky: ["#10163A", "#27306B", "#4C4B8F"], orb: "#EEF0FF", orbX: 0.8,  orbY: 0.22, field: "#1F3340", far: "#2C3F5A", tree: "#0F1C27", road: "#23242E", text: "#FFFFFF" },
};
