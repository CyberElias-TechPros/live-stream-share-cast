import dynamic from "next/dynamic";
const Page = dynamic(() => import("@/pages/Signup"), { ssr: false });
export default Page;
