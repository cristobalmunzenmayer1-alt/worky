import type { Metadata } from "next";
import { ImportView } from "./ImportView";

export const metadata: Metadata = { title: "Importar cartola" };

export default function Page() {
  return <ImportView />;
}
