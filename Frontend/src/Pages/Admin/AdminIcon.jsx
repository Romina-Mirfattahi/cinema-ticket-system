const paths = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  film: "M3 4h18v16H3z M7 4v16 M17 4v16 M3 8h4 M3 12h4 M3 16h4 M17 8h4 M17 12h4 M17 16h4",
  message: "M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5Z",
  building: "m3 9 9-6 9 6H3Z M5 10v9 M10 10v9 M14 10v9 M19 10v9 M3 21h18",
  seats: "M5 3h4v8H5z M15 3h4v8h-4z M3 12h8v6H3z M13 12h8v6h-8z M5 18v3 M9 18v3 M15 18v3 M19 18v3",
  calendar: "M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4",
  ticket: "M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4V5Z M15 5v3 M15 10v4 M15 16v3",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 4a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.8 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  logout: "M9 3H4v18h5 M10 12h12 m-5-5 5 5-5 5",
  arrow: "M4 12h16 m-6-6 6 6-6 6",
  search: "M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
  plus: "M12 4v16 M4 12h16",
  coins: "M20 6c0 2-16 2-16 0s16-2 16 0Z M4 6v5c0 3 16 3 16 0V6 M4 11v5c0 3 16 3 16 0v-5",
  refresh: "M20 7A9 9 0 1 0 21 15 M20 2v6h-6",
};

export default function AdminIcon({ name, size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[name] || paths.grid} /></svg>;
}
