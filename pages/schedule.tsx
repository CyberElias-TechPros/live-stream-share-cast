import dynamic from "next/dynamic";
const Page = dynamic(() => import("@/pages/Schedule"), { ssr: false });
export default Page;
