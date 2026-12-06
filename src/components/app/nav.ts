import {
  ArrowDownRight, ArrowUpRight, ChartColumn, CalendarDays, CreditCard, Gauge, Gift, LayoutDashboard, Mic,
  ListChecks, ChartPie, PiggyBank, Settings, Target, Users, type LucideIcon,
} from "lucide-react";

export interface NavItem { href: string; label: string; icon: LucideIcon }

export const NAV_MAIN: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/cierre", label: "Cierre del día", icon: Mic },
  { href: "/resumen", label: "Resumen quincenal", icon: Gauge },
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
];
export const NAV_ADMIN: NavItem[] = [
  { href: "/admin", label: "Clientes", icon: Users },
];
export const NAV_ACCOUNT: NavItem[] = [
  { href: "/suscripcion", label: "Suscripción", icon: CreditCard },
  { href: "/invita", label: "Invita y gana", icon: Gift },
  { href: "/configuracion", label: "Configuración", icon: Settings },
];
