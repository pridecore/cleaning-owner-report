import type { Metadata } from "next";
import { Root } from "../../root";

export const metadata: Metadata = { title: "Freshka \u00b7 Owner report" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Root lang="en">{children}</Root>;
}
