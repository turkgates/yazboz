import { useState } from 'react'
import { NumberStepper } from '@/components/ui/NumberStepper'
import { Sheet } from '@/components/ui/Sheet'
import { TargetInput } from '@/components/ui/TargetInput'
import type { Game } from '@/types'
import { useGameStore } from '@/stores/gameStore'
import { loadGameWithRounds, syncUpdateGame, syncUpdateRound } from '@/lib/gameSync'
import { renameDetailsKeys } from '@/lib/roundDetails'
import {
  getTeams,
  getEffectiveWinnersCount,
  getPlannedRounds,
  getTarget,
  isEsliGame,
  teamLabel,
} from '@/lib/gameTypes'

interface Props {
  game: Game
  roundsPlayed: number
  onClose: () => void
  onSaved: () => void
}

function remapBankoHistory(
  history: Record<string, number[]>,
  game: Game,
  trimmedNames: string[],
  nameMap: Record<string, string>
): Record<string, number[]> {
  const esli = isEsliGame(game)
  const oldTeams = getTeams(game)
  const newTeams = esli
    ? [[trimmedNames[0], trimmedNames[1]], [trimmedNames[2], trimmedNames[3]]]
    : null

  const next: Record<string, number[]> = {}
  for (const [oldKey, rounds] of Object.entries(history)) {
    let newKey = nameMap[oldKey] ?? oldKey
    if (esli && newTeams) {
      const idx = oldTeams.findIndex((t) => teamLabel(t) === oldKey)
      if (idx >= 0) newKey = teamLabel(newTeams[idx])
    }
    next[newKey] = rounds
  }
  return next
}

function remapEntities(
  entities: string[] | undefined,
  game: Game,
  trimmedNames: string[],
  nameMap: Record<string, string>
): string[] | undefined {
  if (!entities?.length) return entities
  const esli = isEsliGame(game)
  const oldTeams = getTeams(game)
  const newTeams = esli
    ? [[trimmedNames[0], trimmedNames[1]], [trimmedNames[2], trimmedNames[3]]]
    : null

  return entities.map((oldKey) => {
    if (esli && newTeams) {
      const idx = oldTeams.findIndex((t) => teamLabel(t) === oldKey)
      if (idx >= 0) return teamLabel(newTeams[idx])
    }
    return nameMap[oldKey] ?? oldKey
  })
}

const MAX_ROUNDS = 50

export function GameSettingsModal({ game, roundsPlayed, onClose, onSaved }: Props) {
  const { loadGame } = useGameStore()
  // Oynanan ellerden aza inilirse oyun bitmiş mi sürüyor mu belli olmaz
  const minRounds = Math.max(1, roundsPlayed)
  // King'in el sayısı kuraldan gelir
  const showRounds = getPlannedRounds(game) !== undefined && game.game_type !== 'king'
  const savedTarget = getTarget(game)
  const showWinnersCount = !isEsliGame(game) && game.players.length > 2

  const [note, setNote] = useState('note' in game.settings ? (game.settings.note ?? '') : '')
  const [totalRounds, setTotalRounds] = useState(game.total_rounds)
  const [target, setTarget] = useState(savedTarget)
  const [playerNames, setPlayerNames] = useState<string[]>([...game.players])
  const [winnersCount, setWinnersCount] = useState(getEffectiveWinnersCount(game))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSave = async () => {
    const trimmedNames = playerNames.map((n, i) => n.trim() || game.players[i])
    // Skorlar isimle tutulur: aynı isim iki oyuncunun puanını birbirine yazar
    if (new Set(trimmedNames.map((n) => n.toLocaleLowerCase('tr'))).size !== trimmedNames.length) {
      setError('Aynı isim iki kez kullanılamaz')
      return
    }

    if (savedTarget !== undefined && !target) {
      setError('Hedef puanı yaz')
      return
    }

    setSaving(true)
    setError('')

    try {
      const nameMap: Record<string, string> = {}
      game.players.forEach((oldName, i) => {
        if (oldName !== trimmedNames[i]) nameMap[oldName] = trimmedNames[i]
      })

      const playersChanged = Object.keys(nameMap).length > 0
      const esli = isEsliGame(game)
      const newTeams = esli
        ? ([[trimmedNames[0], trimmedNames[1]], [trimmedNames[2], trimmedNames[3]]] as string[][])
        : undefined

      const updatedSettings = {
        ...game.settings,
        note: note.trim() || undefined,
        ...(showWinnersCount ? { winnersCount } : {}),
        ...(savedTarget !== undefined ? { target } : {}),
      }

      let newBankoHistory = game.banko_history
      if (playersChanged && game.banko_history) {
        newBankoHistory = remapBankoHistory(game.banko_history, game, trimmedNames, nameMap)
      }

      const { data, error: updateError } = await syncUpdateGame(game.id, {
        total_rounds: totalRounds,
        players: trimmedNames,
        teams: newTeams,
        settings: updatedSettings,
        ...(newBankoHistory !== game.banko_history ? { banko_history: newBankoHistory } : {}),
      })

      if (updateError) throw updateError

      if (playersChanged) {
        const { rounds: gameRounds } = await loadGameWithRounds(game.id)
        for (const round of gameRounds) {
          const newScores: Record<string, number> = {}
          for (const [key, value] of Object.entries(round.scores)) {
            if (esli && newTeams) {
              const oldTeams = getTeams(game)
              const idx = oldTeams.findIndex((t) => teamLabel(t) === key)
              const newKey = idx >= 0 ? teamLabel(newTeams[idx]) : (nameMap[key] ?? key)
              newScores[newKey] = value
            } else {
              newScores[nameMap[key] ?? key] = value
            }
          }

          const newBankoPlayers = remapEntities(round.banko_players, game, trimmedNames, nameMap)
          const newIndicatorPlayers = remapEntities(round.indicator_players, game, trimmedNames, nameMap)

          const keyMap = { ...nameMap }
          if (esli && newTeams) {
            getTeams(game).forEach((team, i) => {
              keyMap[teamLabel(team)] = teamLabel(newTeams[i])
            })
          }

          await syncUpdateRound(game.id, round.id, {
            scores: newScores,
            details: renameDetailsKeys(round.details, keyMap),
            ...(newBankoPlayers ? { banko_players: newBankoPlayers } : {}),
            ...(newIndicatorPlayers ? { indicator_players: newIndicatorPlayers } : {}),
          })
        }
      }

      if (data) {
        const { rounds: r } = await loadGameWithRounds(game.id)
        loadGame(data, r)
      }

      onSaved()
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Kayıt başarısız')
    } finally {
      setSaving(false)
    }
  }

  const inputClass =
    'w-full h-13 bg-raised rounded-xl px-4 text-white placeholder:text-muted outline-none focus:ring-2 focus:ring-tile'

  return (
    <Sheet
      title="Oyun ayarları"
      onClose={onClose}
      footer={
        <>
          {error && <p className="text-danger text-sm mb-3">{error}</p>}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="w-full h-14 rounded-2xl bg-accent disabled:opacity-60 text-white text-lg font-semibold"
          >
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </>
      }
    >
      <label className="block">
        <span className="block text-soft font-medium mb-2">Oyun adı</span>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Örneğin Cuma gecesi"
          maxLength={50}
          className={inputClass}
        />
      </label>

      {showRounds && (
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-white font-medium">El sayısı</p>
            {roundsPlayed > 0 && <p className="text-muted text-sm">{roundsPlayed} el oynandı</p>}
          </div>
          <NumberStepper value={totalRounds} min={minRounds} max={MAX_ROUNDS} onChange={setTotalRounds} />
        </div>
      )}

      {savedTarget !== undefined && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-white font-medium">Hedef puan</p>
          <TargetInput value={target} onChange={setTarget} />
        </div>
      )}

      {showWinnersCount && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-white font-medium">Kaç kişi kazanır?</p>
          <NumberStepper
            value={winnersCount}
            min={1}
            max={game.players.length - 1}
            onChange={setWinnersCount}
          />
        </div>
      )}

      <div>
        <p className="text-soft font-medium mb-2">Oyuncular</p>
        <div className="space-y-2">
          {playerNames.map((name, i) => (
            <input
              key={i}
              type="text"
              aria-label={`Oyuncu ${i + 1}`}
              value={name}
              onChange={(e) =>
                setPlayerNames((prev) => prev.map((n, j) => (j === i ? e.target.value : n)))
              }
              maxLength={30}
              placeholder={game.players[i]}
              className={inputClass}
            />
          ))}
        </div>
      </div>
    </Sheet>
  )
}
