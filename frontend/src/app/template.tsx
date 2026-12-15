/**
 * Wraps every page and is re-created on each navigation (unlike layout.tsx),
 * so the page-enter animation in components.css plays once per page change.
 */
export default function Template({ children }: { children: React.ReactNode }) {
 return <div className="page-transition">{children}</div>;
}
