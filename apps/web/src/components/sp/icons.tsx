// Bộ biểu tượng SafePause: khung 24, nét 1.7, đầu tròn. Thêm hình mới thì giữ đúng cách vẽ này, không dùng emoji hay ký tự.
const PATHS = {
  alert: "M12 4.2 21 19.5H3zM12 10v4.2M12 17v.01",
  "arrow-left": "M19 12H5M11 6l-6 6 6 6",
  "arrow-out": "M8 16 17 7M9 7h8v8",
  "arrow-right": "M5 12h14M13 6l6 6-6 6",
  bank: "M4 10 12 5l8 5zM6 10v7M10 10v7M14 10v7M18 10v7M4 19.5h16",
  bell: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4",
  bolt: "M13 3.500 5.500 13.500H11L10 20.500l8-10.500h-5.500z",
  check: "M5 12.5 10 17.5 19.5 7",
  "chevron-down": "M7 10l5 5 5-5",
  "chevron-right": "M10 7l5 5-5 5",
  clock: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2",
  copy: "M9 9h10.5v10.5H9zM15 9V4.5H4.5V15H9",
  download: "M12 4v11M7 10.5l5 5 5-5M5 20h14",
  edit: "M4.5 19.5l1-4L16 5l3 3L8.500 18.500zM14 7l3 3",
  eye: "M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12zM12 9.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6z",
  "eye-off": "M4 4l16 16M9.5 5.8A9 9 0 0 1 12 5.5c3.7 0 7 2 9.5 6.5a15 15 0 0 1-2.7 3.5M6.3 7.5A15 15 0 0 0 2.5 12c2.5 4.5 5.8 6.5 9.5 6.5 1.5 0 2.9-.3 4.2-1M10 10.2a2.8 2.8 0 0 0 3.9 3.9",
  filter: "M4 6.5h16M7 12h10M10 17.5h4",
  flag: "M6 21V4M6 5h11.5l-2 3.7 2 3.8H6",
  globe: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM3.5 12h17M12 3.5c2.5 2.4 3.7 5.2 3.7 8.5s-1.2 6.1-3.7 8.5c-2.5-2.4-3.7-5.2-3.7-8.5S9.5 5.9 12 3.5z",
  heart: "M12 20C7 16.500 4 13.300 4 9.700A4.200 4.200 0 0 1 12 7.600a4.200 4.200 0 0 1 8 2.100C20 13.300 17 16.500 12 20z",
  help: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM9.5 9.7a2.5 2.5 0 1 1 3.7 2.2c-.8.4-1.2.9-1.2 1.8M12 16.5v.01",
  history: "M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4.5v4.2h4.2M12 8v4.3l2.8 1.7",
  home: "M4.5 11 12 4.5l7.5 6.5M6.5 9.5v10h11v-10M10 19.5V14h4v5.5",
  image: "M4 5h16v14H4zM4 16l4.5-4.5 4 4 2.5-2.5 5 5M15.5 8.5v.01",
  info: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 11v5.5M12 7.8v.01",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1",
  lock: "M6 10.5h12V20H6zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2",
  logout: "M14 4.5H5.5v15H14M10 12h10M16.5 8.5 20 12l-3.5 3.5",
  mail: "M3.5 6h17v12.5h-17zM4 6.5l8 6.5 8-6.5",
  menu: "M4 7h16M4 12h16M4 17h16",
  message: "M4 5h16v11.5h-8.5L7 20.5v-4H4z",
  mic: "M12 3.5a2.8 2.8 0 0 1 2.8 2.800v5a2.800 2.800 0 0 1-5.600 0v-5A2.800 2.800 0 0 1 12 3.500zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21",
  pause: "M8.5 5.5v13M15.5 5.5v13",
  phone: "M6.5 4h3L11 8 9 9.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 5 5.6 1.5 1.5 0 0 1 6.5 4z",
  device: "M7.5 3h9v18h-9zM11 18h2",
  plus: "M12 5v14M5 12h14",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5M20 14v2.5M14 20v-1M17.5 20H20v-1M7 7v.01M17 7v.01M7 17v.01",
  search: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 20 20",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM9 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
  share: "M12 15V4M8 7.5l4-4 4 4M6.5 11H5v9.5h14V11h-1.5",
  shield: "M12 3.5 19 6v5.5c0 4.3-2.7 7.3-7 9-4.3-1.7-7-4.7-7-9V6z",
  stop: "M8.3 3.5h7.4l5 5v7.1l-5 5H8.3l-5-5V8.5zM12 7.800v5M12 16v.01",
  trash: "M5 7h14M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.5 10.5v6M13.5 10.5v6",
  user: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.5 20c.6-3.900 3.200-6 7.500-6s6.900 2.100 7.500 6",
  users: "M9 4.5a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4zM3 19.5c.4-3.600 2.600-5.500 6-5.500s5.600 1.900 6 5.500M15.500 5a3 3 0 0 1 0 5.600M17 14.300c2.300.6 3.600 2.300 4 5.200",
  "wifi-off": "M4 4l16 16M8.5 16a5 5 0 0 1 6 0M5.5 12.5a9.5 9.5 0 0 1 4.5-2.300M14 10.300a9.500 9.500 0 0 1 4.500 2.200M3 9a13.500 13.500 0 0 1 3.500-2.200M10 5.600A13.500 13.500 0 0 1 21 9M12 19.500v.01",
  video: "M3.500 6.500h11.500v11H3.500zM15 10.500l5.500-3v9l-5.500-3",
  x: "M6 6l12 12M18 6 6 18",
} as const;

export type IconName = keyof typeof PATHS;

/** Trang trí theo mặc định (ẩn với trình đọc màn hình). Biểu tượng đứng một mình thì truyền `label`. */
export function Icon({ name, size = 22, label, className }: { name: IconName; size?: number; label?: string; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
