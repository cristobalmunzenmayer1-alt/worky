import type { Metadata } from "next";
import { TransactionsView } from "@/components/finance/TransactionsView";
export const metadata: Metadata = { title: "Gastos" };
export default function Page() { return <TransactionsView kind="expense" />; }
