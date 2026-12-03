import type { CSSProperties } from "react";
const paths: Record<string, string> = {
  plus: "M12 5v14M5 12h14",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  film: "M4 3h16v18H4zM4 8h16M4 16h16M8 3v18M16 3v18",
  phone: "M7 2h10v20H7zM10 18h4",
  folder: "M3 6h7l2 2h9v12H3z",
  settings:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
  play: "m9 5 11 7-11 7z",
  pause: "M8 5v14M16 5v14",
  chevron: "m9 5 7 7-7 7",
  down: "m6 9 6 6 6-6",
  check: "m5 12 4 4L19 6",
  close: "m6 6 12 12M18 6 6 18",
  upload: "M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5",
  download: "M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4",
  image: "M3 3h18v18H3zM3 16l6-6 6 6 3-3 3 3M16 7h.01",
  script: "M5 3h14v18H5zM8 8h8M8 12h8M8 16h5",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2",
  mic: "M9 3h6v10H9zM6 10v3a6 6 0 0 0 12 0v-3M12 19v3M8 22h8",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
  save: "M3 3h15l3 3v15H3zM7 3v6h10V3M7 21v-8h10v8",
  menu: "M4 6h16M4 12h16M4 18h16",
  back: "m14 5-7 7 7 7",
  search: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14m5 12 6 6",
  help: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5M12 17h.01",
  headphones: "M3 14v-2a9 9 0 0 1 18 0v2M3 12h4v8H3zM17 12h4v8h-4z",
  user: "M8 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0M4 21v-3a8 8 0 0 1 16 0v3",
};
export default function Icon({
  name,
  size = 20,
  style,
}: {
  name: string;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.film} />
    </svg>
  );
}
