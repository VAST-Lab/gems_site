import { Link } from "react-router-dom";

export default function Topbar() {
  return (
    <header className="sticky top-0 z-50 flex items-center justify-between gap-3.5 border-b border-border bg-[#0b0c10]/86 px-6 py-4 backdrop-blur-md">
      <Link to="/" className="flex items-center transition-opacity hover:opacity-90">
        <img src={`${import.meta.env.BASE_URL}assets/img/GemScan.logo.PNG`} alt="GEMSCANS" className="block h-[84px] w-auto object-contain" />
      </Link>
    </header>
  );
}
