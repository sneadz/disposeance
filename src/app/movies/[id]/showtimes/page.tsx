import Link from 'next/link'
import { createClient } from '@/lib/supabase-server'
import { notFound, redirect } from 'next/navigation'
import ShowtimesForm from './ShowtimesForm'
import { ChevronLeft } from 'lucide-react'

function formatDate(dateStr: string): string {
  const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
  const months = ['jan', 'fév', 'mar', 'avr', 'mai', 'juin', 'jul', 'aoû', 'sep', 'oct', 'nov', 'déc']
  const d = new Date(dateStr + 'T00:00:00')
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`
}

export default async function SelectShowtimesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: movieId } = await params;
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', user.id).single()
  if (!profile?.is_admin) redirect(`/movies/${movieId}`)

  const [{ data: movie }, { data: dayVotes }] = await Promise.all([
    supabase.from('movies').select('id, title, status').eq('id', movieId).single(),
    supabase.from('day_votes').select('date').eq('movie_id', movieId).eq('available', true),
  ])
  if (!movie) notFound()

  const counts: Record<string, number> = {}
  for (const v of dayVotes ?? []) counts[v.date] = (counts[v.date] ?? 0) + 1

  const maxVotes = Math.max(...Object.values(counts), 0)
  const tiedDates: { date: string; label: string; votes: number }[] =
    maxVotes > 0
      ? Object.entries(counts)
          .filter(([, v]) => v === maxVotes)
          .map(([date, votes]) => ({ date, label: formatDate(date), votes }))
          .sort((a, b) => a.date.localeCompare(b.date))
      : []

  return (
    <main className="min-h-screen bg-base text-ink">
      <header className="sticky top-0 z-10 bg-base/85 backdrop-blur-md shadow-[inset_0_-1px_0_rgba(255,255,255,0.07)] px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href="/" className="p-1.5 -ml-1.5 flex items-center text-ink-muted active:text-ink transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <p className="text-base font-semibold leading-none">Saisie des horaires</p>
            <p className="text-xs text-ink-muted mt-0.5">{movie.title}</p>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
        {tiedDates.length > 0 ? (
          <div className="rounded-2xl p-4 flex items-center gap-3 bg-accent/10 border border-accent/20">
            <span className="text-2xl">{tiedDates.length > 1 ? '⚖️' : '📅'}</span>
            <div>
              <p className="text-xs uppercase font-semibold tracking-wider text-accent">
                {tiedDates.length > 1
                  ? `${tiedDates.length} jours ex-æquo — ${tiedDates[0].votes} vote${tiedDates[0].votes > 1 ? 's' : ''} chacun`
                  : 'Jour le plus voté'}
              </p>
              <p className="text-xl font-bold mt-0.5">
                {tiedDates.map(d => d.label).join(' · ')}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-accent/10 border border-accent/20 rounded-2xl p-4 text-accent text-sm">
            Aucun vote pour le moment — tu peux quand même saisir des horaires.
          </div>
        )}

        <ShowtimesForm movieId={movieId} tiedDates={tiedDates} />
      </div>
    </main>
  )
}
