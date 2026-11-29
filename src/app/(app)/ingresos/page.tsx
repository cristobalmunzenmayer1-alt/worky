import type { Metadata } from "next";
import { TransactionsView } from "@/components/finance/TransactionsView";
export const metadata: Metadata = { title: "Ingresos" };
export default function Page() { return <TransactionsView kind="income" />; }
