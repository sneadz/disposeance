import Link from 'next/link'
import { createClient } from '@/lib/supabase-server'
import { notFound, redirect } from 'next/navigation'
import CloseMovieForm from './CloseMovieForm'
import { ChevronLeft } from 'lucide-react'

function formatDatetime(datetimeStr: string): string {
  const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
  const months = ['jan', 'fév', 'mar', 'avr', 'mai', 'juin', 'jul', 'aoû', 'sep', 'oct', 'nov', 'déc']
  const d = new Date(datetimeStr)
  const h = String(d.getUTCHours()).padStart(2, '0')
  const m = String(d.getUTCMinutes()).padStart(2, '0')
  return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]} · ${h}:${m}`
}

export default async function CloseMoviePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', user.id).single()
  if (!profile?.is_admin) redirect(`/movies/${id}`)

  const [{ data: movie }, { data: showtimes }, { data: timeVotes }] = await Promise.all([
    supabase.from('movies').select('id, title, status, participant_ids').eq('id', id).single(),
    supabase.from('showtimes').select('id, datetime').eq('movie_id', id).order('datetime'),
    supabase.from('time_votes').select('showtime_id').eq('available', true),
  ])
  if (!movie) notFound()

  const participantCount = (movie.participant_ids ?? []).length

  const showtimesWithVotes = (showtimes ?? []).map(st => ({
    id: st.id,
    label: formatDatetime(st.datetime),
    voteCount: (timeVotes ?? []).filter(v => v.showtime_id === st.id).length,
  }))

  return (
    <main className="min-h-screen bg-base text-ink">
      <header className="sticky top-0 z-10 bg-base/85 backdrop-blur-md shadow-[inset_0_-1px_0_rgba(255,255,255,0.07)] px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href="/" className="p-1.5 -ml-1.5 flex items-center text-ink-muted active:text-ink transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <p className="text-base font-semibold leading-none">Confirmer la séance</p>
            <p className="text-xs text-ink-muted mt-0.5">{movie.title}</p>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6">
        <CloseMovieForm movieId={id} showtimes={showtimesWithVotes} participantCount={participantCount} />
      </div>
    </main>
  )
}
