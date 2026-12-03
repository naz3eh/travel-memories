"use client";

import { useParams } from "next/navigation";
import { PassportProfileClient } from "@/components/PassportProfileClient";

// Unknown or private handle (404). Owners still see their own passport from their session;
// everyone else gets the friendly "No passport here yet" page with "Create my passport".
export default function PassportNotFound() {
  const params = useParams<{ username: string }>();
  return <PassportProfileClient username={decodeURIComponent(params?.username ?? "").toLowerCase()} />;
}
