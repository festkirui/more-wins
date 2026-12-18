import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer>
      <div className="wrap footer">
        <Link className="brand" href="/#home">
          <span className="brandmark">MW</span>
          <span>
            MORE WINS
            <small>DAILY FOOTBALL INTELLIGENCE</small>
          </span>
        </Link>
        <span>© 2026 MORE WINS. BET RESPONSIBLY.</span>
        <div>
          <Link href="/#approach">Our approach</Link>
          <Link href="/#plans">Membership</Link>
          <Link href="/member">Member Portal</Link>
          <Link href="/admin">Analyst Desk</Link>
          <Link href="/#home">Back to top ↑</Link>
        </div>
      </div>
      <div className="wrap footnote">
        18+ only. Sports betting involves risk. No selection or analysis guarantees a
        result. Please play responsibly and only where legal.
      </div>
    </footer>
  );
}
