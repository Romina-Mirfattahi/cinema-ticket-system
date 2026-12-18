import logo from "./assets/brand/ticketino-approved.png";
import "./BrandLogo.css";

export default function BrandLogo({ iconOnly = false }) {
  return <span className={`ticketino-logo${iconOnly ? " ticketino-logo-icon" : ""}`}>
    <img src={logo} alt="Ticketino" width="2172" height="724" decoding="async" />
  </span>;
}
