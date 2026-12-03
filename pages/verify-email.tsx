import dynamic from "next/dynamic";
const Page = dynamic(() => import("@/pages/VerifyEmail"), { ssr: false });
export default Page;
