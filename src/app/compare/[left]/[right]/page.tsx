import ComparePassportsClient from "@/components/ComparePassportsClient";

// Only the public shell is cached. Owner/private records stay in the browser.
export const dynamic = "force-static";
export const revalidate = 600;
export default function Page() { return <ComparePassportsClient />; }
