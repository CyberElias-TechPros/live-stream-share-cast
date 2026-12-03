import dynamic from "next/dynamic";
import ProtectedRoute from "@/components/ProtectedRoute";
const Page = dynamic(() => import("@/pages/Moderation"), { ssr: false });
export default function Route() { return <ProtectedRoute><Page /></ProtectedRoute>; }
