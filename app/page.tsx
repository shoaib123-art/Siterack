import PortfolioDashboard from "@/components/desktop/PortfolioDashboard";
import HomeClient from "@/components/home/HomeClient";

export default function HomePage() {
  return (
    <>
      {/* Desktop Portfolio Dashboard (>= 1024 px) */}
      <div className="hidden lg:block">
        <PortfolioDashboard />
      </div>

      {/* Phone Home Screen (< 1024 px): frozen design wired to real Supabase data */}
      <HomeClient />
    </>
  );
}
