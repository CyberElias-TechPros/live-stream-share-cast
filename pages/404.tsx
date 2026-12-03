import dynamic from "next/dynamic";
const Page = dynamic(() => import("@/pages/NotFound"), { ssr: false });
export default Page;
