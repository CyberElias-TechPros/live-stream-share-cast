import dynamic from "next/dynamic";
const Page = dynamic(() => import("@/pages/Library"), { ssr: false });
export default Page;
