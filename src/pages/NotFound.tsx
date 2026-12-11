import { Link } from "react-router-dom";
import { usePageTitle } from "../components/ui";

export default function NotFound() {
  usePageTitle("Page not found");
  return (
    <div className="narrow page">
      <span className="eyebrow">404</span>
      <h1>Wrong <em>stop.</em></h1>
      <p className="lead">That page doesn't exist. It may have moved.</p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
        <Link className="btn primary" to="/courses">See all courses</Link>
        <Link className="btn" to="/">Academy home</Link>
      </div>
    </div>
  );
}
