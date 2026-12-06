import type { Metadata } from "next";
import { InviteView } from "./InviteView";

export const metadata: Metadata = { title: "Invita y gana" };

export default function Page() {
  return <InviteView />;
}
