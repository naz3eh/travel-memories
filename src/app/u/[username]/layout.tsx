import { PassportAliasBoundary } from "@/components/PassportAliasBoundary";

export default async function PassportLayout({ params, children }: {
  params: Promise<{ username: string }>; children: React.ReactNode;
}) {
  return <PassportAliasBoundary username={(await params).username}>{children}</PassportAliasBoundary>;
}
