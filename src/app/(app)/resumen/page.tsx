import type { Metadata } from "next";
import { ResumenView } from "./ResumenView";

export const metadata: Metadata = { title: "Resumen quincenal" };

export default function Page() {
  return <ResumenView />;
}
