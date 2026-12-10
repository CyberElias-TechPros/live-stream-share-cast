import dynamic from "next/dynamic";
const Page = dynamic(() => import("@/pages/Index"), { ssr: false });
export default Page;
