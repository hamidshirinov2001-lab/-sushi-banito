/**
 * Route enter transition.
 * Content is visible from the first paint (no opacity:0 waiting for JavaScript): only a short CSS transform plays,
 * so the first view and every page change appear at once. Re-runs on each navigation because templates remount.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
