import React from "react";
import { PassportProfileClient } from "@/components/PassportProfileClient";

export default async function UserPassportPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return <PassportProfileClient username={decodeURIComponent(username)} />;
}
