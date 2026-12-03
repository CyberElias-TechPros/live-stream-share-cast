import dynamic from "next/dynamic";
import ProtectedRoute from "@/components/ProtectedRoute";
const Page = dynamic(() => import("@/pages/CreateStream"), { ssr: false });
export default function Route() { return <ProtectedRoute requireStreamer><Page /></ProtectedRoute>; }
