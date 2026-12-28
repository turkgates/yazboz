import { AnimatePresence } from 'framer-motion'
import { GAME_RULES, type GameRulesKey } from '@/lib/gameRules'
import { Sheet } from '@/components/ui/Sheet'

interface GameRulesModalProps {
  gameType: GameRulesKey | string
  isOpen: boolean
  onClose: () => void
}

export function GameRulesModal({ gameType, isOpen, onClose }: GameRulesModalProps) {
  const rules = GAME_RULES[gameType as GameRulesKey]
  if (!rules) return null

  return (
    <AnimatePresence>
      {isOpen && (
        <Sheet title={rules.title} onClose={onClose}>
          <p className="text-soft">{rules.description}</p>
          {rules.sections.map((section) => (
            <section key={section.title}>
              <h4 className="text-white font-semibold mb-2">{section.title}</h4>
              {Array.isArray(section.content) ? (
                <ul className="list-disc pl-5 space-y-1.5 text-soft marker:text-muted">
                  {section.content.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-soft">{section.content}</p>
              )}
            </section>
          ))}
        </Sheet>
      )}
    </AnimatePresence>
  )
}
