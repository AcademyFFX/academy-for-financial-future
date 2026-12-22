import { IntelligenceSessionGate } from "@/components/intelligence-session-gate";
export const dynamic = "force-dynamic";
export default function Layout({children}:{children:React.ReactNode}) {
  return <IntelligenceSessionGate returnPath="/academic-evidence">{children}</IntelligenceSessionGate>;
}
