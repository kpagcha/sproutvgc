import type { Component } from 'vue'
import {
  BookOpen,
  Calculator,
  ChartColumn,
  ChartColumnBig,
  Gamepad2,
  Gauge,
  GraduationCap,
  Scale,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Wrench,
} from '@lucide/vue'
import type { AreaId } from '@/lib/areas'

// Each area's icon, and each of its sections', by its key: the home page's cards and the phones' drawer share them.

export const AREA_ICONS: Record<AreaId, Component> = {
  meta: TrendingUp,
  tools: Wrench,
  quizzes: GraduationCap,
  dex: BookOpen,
}

export const SECTION_ICONS: Record<string, Component> = {
  rankings: ChartColumn,
  tournaments: Trophy,
  tiers: ChartColumnBig,
  speedCompare: Scale,
  calc: Calculator,
  damageSolver: Target,
  simulator: Gamepad2,
  speedSolver: Gauge,
  teamBuilder: Users,
  matchups: Swords,
}
