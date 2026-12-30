const paths = {
  chat: "M10 4v12M4 10h12",
  today: "M4 5h12v11H4zM4 8.500h12M7.500 3v3M12.500 3v3",
  customers: "M10 9.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM4 17c.4-3.400 2.700-5 6-5s5.600 1.600 6 5",
  bookings: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM10 6v4l3 2",
  money: "M5 3h10v14l-2.500-1.500L10 17l-2.500-1.500L5 17zM8 7h4M8 10.500h4",
  products: "M3.500 6.500 10 3l6.500 3.500v7L10 17l-6.500-3.500zM3.500 6.500 10 10l6.500-3.500M10 10v7",
  projects: "M3 5.500h5l1.500 2H17V16H3z",
  documents: "M5 3h6.500L15 6.500V17H5zM11 3v4h4M8 10.500h4M8 13.500h4",
  connections: "M8 12 12 8M9 5.500l1.500-1.500a3.500 3.500 0 0 1 5 5L14 10.500M11 14.500 9.500 16a3.500 3.500 0 0 1-5-5L6 9.500",
  research: "M9 14.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11ZM13 13l4 4",
  activity: "M3 10h3.500L9 4.500l3 11 2-5.500h3",
  checkup: "M5 3.500h10V17H5zM7.500 10.500l2 2 3.500-4.500",
  assistant: "M4 4h12v9H9.500L6 16.500V13H4zM7.500 8.500h.01M10 8.500h.01M12.500 8.500h.01",
  settings: "M3 6.500h7M14 6.500h3M12 4.500v4M3 13.500h3M10 13.500h7M8 11.500v4",
  admin: "M4 16V9.500M10 16V4M16 16v-4",
  mic: "M10 3a2.500 2.500 0 0 0-2.500 2.500v4a2.500 2.500 0 0 0 5 0v-4A2.500 2.500 0 0 0 10 3ZM4.500 9.500a5.500 5.500 0 0 0 11 0M10 15v2.500",
  play: "M7 4.500v11l8.500-5.500Z",
  up: "M10 16.500v-13M4.500 9 10 3.500 15.500 9",
  stop: "M6 6h8v8H6z",
};
export type IconName = keyof typeof paths;

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" width="20" height="20" viewBox="0 0 20 20" fill={name === "stop" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={name === "up" ? 2 : 1.4} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
    <path d={paths[name]} />
  </svg>
);

/** Each part of the app has its own colour. ModelCorp's own is the blue of Connections. No orange: that's Claude's. All are light enough for black icons and text on top. */
export const hues: Partial<Record<IconName, string>> = {
  today: "#ffd84d",
  checkup: "#46d97f",
  customers: "#ff7eb6",
  bookings: "#b9e34b",
  money: "#2ed3a8",
  products: "#e58bff",
  projects: "#ad93ff",
  documents: "#3fcbf5",
  connections: "#4d9fff",
  research: "#3fcbf5",
  activity: "#ff8095",
  assistant: "#5fe0d0",
  settings: "#aeb6c2",
  admin: "#8d9bff",
};

/** An icon on a tile of its colour. */
export const Tile = ({ name }: { name: IconName }) => (
  <span className="tile" style={{ background: hues[name] }}>
    <Icon name={name} />
  </span>
);

/** The same icon as a CSS picture. */
export const picture = (name: IconName) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" stroke="#0a0a0a" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`)}")`;
