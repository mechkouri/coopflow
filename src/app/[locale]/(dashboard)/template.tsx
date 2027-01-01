/** A template remounts on every navigation, which replays the short entrance animation. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
