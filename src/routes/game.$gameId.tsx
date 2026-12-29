import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { getLocalSession } from '@/lib/supabase'
import { is101Game, isBankoluGame, isSayiliGame, isScoreGameType } from '@/lib/gameTypes'
import { BankoluGameView } from '@/components/game/BankoluGameView'
import { CezaliGameView } from '@/components/game/CezaliGameView'
import { OkeyYuzbirGameView } from '@/components/game/OkeyYuzbirGameView'
import { SayiliGameView } from '@/components/game/SayiliGameView'
import { ScoreGameView } from '@/components/game/ScoreGameView'
import { useGameRecorder } from '@/hooks/useGameRecorder'

export const Route = createFileRoute('/game/$gameId')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: GamePage,
})

function GamePage() {
  const { gameId } = Route.useParams()
  const recorder = useGameRecorder(gameId)
  const { game, loading } = recorder

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!game) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-white text-lg font-semibold">Oyun bulunamadı</p>
        <p className="text-soft">Silinmiş olabilir ya da bu telefonda kopyası yok.</p>
        <Link to="/home" className="h-12 px-6 rounded-xl bg-raised text-white font-medium flex items-center">
          Ana sayfaya dön
        </Link>
      </div>
    )
  }

  const View = isSayiliGame(game)
    ? SayiliGameView
    : is101Game(game)
      ? OkeyYuzbirGameView
      : isBankoluGame(game)
        ? BankoluGameView
        : isScoreGameType(game.game_type)
          ? ScoreGameView
          : CezaliGameView

  return <View recorder={recorder} game={game} />
}
