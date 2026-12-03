import dynamic from "next/dynamic";
const Page = dynamic(() => import("@/pages/Offline"), { ssr: false });
export default Page;
