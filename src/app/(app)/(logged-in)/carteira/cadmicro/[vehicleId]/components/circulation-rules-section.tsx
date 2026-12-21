import { CIRCULATION_RULES } from '@/lib/cadmicro/circulation-rules'
import type { CirculationRule } from '@/lib/cadmicro/types'

export function CirculationRulesSection() {
  return (
    <div className="flex flex-col gap-2">
      {CIRCULATION_RULES.map(rule => (
        <RuleCard key={rule.title} rule={rule} />
      ))}
    </div>
  )
}

const HIGHLIGHTED_RULE = 'Ciclomotores são proibidos.'

function RuleCard({ rule }: { rule: CirculationRule }) {
  const highlightIndex = rule.description.indexOf(HIGHLIGHTED_RULE)

  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-background p-4">
      <p className="text-sm font-medium leading-4 text-foreground">
        {rule.title}
      </p>
      {highlightIndex === -1 ? (
        <p className="text-sm leading-5 text-foreground-light">
          {rule.description}
        </p>
      ) : (
        <p className="text-sm leading-5 text-foreground-light">
          {rule.description.slice(0, highlightIndex)}
          <span className="text-foreground">{HIGHLIGHTED_RULE}</span>
        </p>
      )}
    </div>
  )
}
