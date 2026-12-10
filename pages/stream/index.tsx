import dynamic from "next/dynamic";
const Page = dynamic(() => import("@/pages/Browse"), { ssr: false });
export default Page;
