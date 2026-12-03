import dynamic from "next/dynamic";
const Legal = dynamic(() => import("@/pages/Legal"), { ssr: false });
export default function Page() { return <Legal kind="privacy" />; }
