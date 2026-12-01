import type { Metadata } from "next";
import { CierreView } from "./CierreView";

export const metadata: Metadata = { title: "Cierre del día" };

export default function Page() {
  return <CierreView />;
}
