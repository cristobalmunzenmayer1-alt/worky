import type { Metadata } from "next";
import { AiChat } from "./AiChat";
export const metadata: Metadata = { title: "WORKY AI" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <AiChat configured={Boolean(process.env.ANTHROPIC_API_KEY)} />;
}
