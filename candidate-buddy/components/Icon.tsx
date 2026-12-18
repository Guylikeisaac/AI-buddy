/** Demo pages only. */
const PATHS = {
  job: "M3 7h18v13H3zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18",
  bolt: "M13 2 5 13h6l-1 9 8-11h-6z",
  file: "M6 3h9l4 4v14H6zM9 11h6M9 15h6",
  share: "M18 2.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M6 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M18 16.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4",
  save: "M6 3h12v18l-6-5-6 5z",
  info: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M12 11v5M12 8v.1",
  spark: "M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8zM19 3v4M17 5h4",
  pin: "M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12zM12 6.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5",
  clock: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M12 7v5l3 2",
  star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.300l-5.500 2.900 1-6.200L3 9.600l6.200-.9z",
  date: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
} as const;
export type IconName = keyof typeof PATHS;

export const Icon = ({ n }: { n: IconName }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[n]} /></svg>;
export const Logo = ({ name }: { name: string }) => (
  <span className="logo" aria-hidden="true">{name === "SyncUp" ? <svg viewBox="0 0 100 100"><path d="M46.5 5.5Q50 0 53.5 5.500L97 88Q100 95 93 95.500Q50 84 7 95.500Q0 95 3 88Z" /></svg> : name.replace("Demo ", "")[0]}</span>
);
