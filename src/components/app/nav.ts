import {
  ArrowDownRight, ArrowUpRight, ChartColumn, CalendarDays, CreditCard, LayoutDashboard,
  ListChecks, ChartPie, PiggyBank, Settings, Sparkles, Target, type LucideIcon,
} from "lucide-react";

export interface NavItem { href: string; label: string; icon: LucideIcon }

export const NAV_MAIN: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/gastos", label: "Gastos", icon: ArrowDownRight },
  { href: "/ingresos", label: "Ingresos", icon: ArrowUpRight },
  { href: "/presupuestos", label: "Presupuestos", icon: ChartPie },
  { href: "/ahorros", label: "Ahorros", icon: PiggyBank },
  { href: "/estadisticas", label: "Estadísticas", icon: ChartColumn },
];
export const NAV_LIFE: NavItem[] = [
  { href: "/calendario", label: "Calendario", icon: CalendarDays },
  { href: "/objetivos", label: "Objetivos", icon: Target },
  { href: "/habitos", label: "Hábitos y tareas", icon: ListChecks },
  { href: "/ai", label: "WORKY AI", icon: Sparkles },
];
export const NAV_ACCOUNT: NavItem[] = [
  { href: "/suscripcion", label: "Suscripción", icon: CreditCard },
  { href: "/configuracion", label: "Configuración", icon: Settings },
];
