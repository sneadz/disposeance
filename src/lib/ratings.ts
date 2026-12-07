import type { SupabaseClient } from '@supabase/supabase-js'

const TZ = 'Europe/Paris'

export function isValidRating(value: number): boolean {
  return Number.isFinite(value) && value >= 0.5 && value <= 5 && Number.isInteger(value * 2)
}

export function formatRating(value: number): string {
  return value.toFixed(1)
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// "Sam. 6 déc · 20:30"
export function formatSeanceDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: TZ }).format(d)
  const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', timeZone: TZ }).format(d)
  const month = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: TZ }).format(d).replace('.', '')
  const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(d)
  return `${capitalize(weekday)} ${day} ${month} · ${time}`
}

// "Décembre" (année ajoutée si ce n'est pas l'année en cours)
export function formatMonthLabel(iso: string | null): string {
  if (!iso) return 'Sans date'
  const d = new Date(iso)
  const sameYear =
    new Intl.DateTimeFormat('fr-FR', { year: 'numeric', timeZone: TZ }).format(d) ===
    new Intl.DateTimeFormat('fr-FR', { year: 'numeric', timeZone: TZ }).format(new Date())
  const label = new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    ...(sameYear ? {} : { year: 'numeric' }),
    timeZone: TZ,
  }).format(d)
  return capitalize(label)
}

export interface PendingRating {
  movieId: string
  title: string
  posterUrl: string | null
  dateLabel: string
  withLabel: string
  ratingsCount: number
}

/**
 * Séances à noter pour un utilisateur :
 * film "closed", séance finale passée, notation non annulée, l'utilisateur y participait
 * (dans participant_ids et, si des votes existent sur le créneau final, disponible sur ce créneau)
 * et ne l'a pas encore notée.
 */
export async function getPendingRatings(
  supabase: SupabaseClient,
  userId: string
): Promise<PendingRating[]> {
  const { data: movies } = await supabase
    .from('movies')
    .select('id, title, poster_url, participant_ids, final_showtime_id')
    .eq('status', 'closed')
    .is('rating_cancelled_at', null)
    .not('final_showtime_id', 'is', null)
    .contains('participant_ids', [userId])

  if (!movies?.length) return []

  const showtimeIds = movies.map((m) => m.final_showtime_id as string)
  const movieIds = movies.map((m) => m.id as string)

  const [{ data: showtimes }, { data: votes }, { data: ratings }] = await Promise.all([
    supabase.from('showtimes').select('id, datetime').in('id', showtimeIds).lt('datetime', new Date().toISOString()),
    supabase.from('time_votes').select('user_id, showtime_id, available').in('showtime_id', showtimeIds),
    supabase.from('movie_ratings').select('movie_id, user_id').in('movie_id', movieIds),
  ])

  const pastShowtimes = new Map((showtimes ?? []).map((s) => [s.id as string, s.datetime as string]))
  const rated = new Set((ratings ?? []).filter((r) => r.user_id === userId).map((r) => r.movie_id as string))

  const candidates = movies
    .filter((m) => pastShowtimes.has(m.final_showtime_id as string) && !rated.has(m.id as string))
    .map((m) => {
      const showtimeId = m.final_showtime_id as string
      const showtimeVotes = (votes ?? []).filter((v) => v.showtime_id === showtimeId)
      const attendees =
        showtimeVotes.length > 0
          ? showtimeVotes.filter((v) => v.available).map((v) => v.user_id as string)
          : ((m.participant_ids ?? []) as string[])
      return { movie: m, datetime: pastShowtimes.get(showtimeId)!, attendees }
    })
    .filter((c) => c.attendees.includes(userId))
    .sort((a, b) => b.datetime.localeCompare(a.datetime))

  if (!candidates.length) return []

  const otherIds = Array.from(new Set(candidates.flatMap((c) => c.attendees))).filter((id) => id !== userId)
  const { data: profiles } = otherIds.length
    ? await supabase.from('profiles').select('id, pseudo').in('id', otherIds)
    : { data: [] as { id: string; pseudo: string }[] }
  const pseudos = new Map((profiles ?? []).map((p) => [p.id as string, p.pseudo as string]))

  return candidates.map(({ movie, datetime, attendees }) => {
    const names = attendees.filter((id) => id !== userId).map((id) => pseudos.get(id)).filter(Boolean) as string[]
    return {
      movieId: movie.id as string,
      title: movie.title as string,
      posterUrl: (movie.poster_url as string | null) ?? null,
      dateLabel: formatSeanceDate(datetime),
      withLabel: names.length ? `avec ${names.join(', ')}` : '',
      ratingsCount: (ratings ?? []).filter((r) => r.movie_id === movie.id).length,
    }
  })
}

export interface GroupMemberRating {
  userId: string
  pseudo: string
  avatarUrl: string | null
  rating: number
}

export interface RatedSeance {
  movieId: string
  title: string
  posterUrl: string | null
  dateLabel: string
  monthLabel: string
  ownerRating: number
  viewerRating: number | null
  members: GroupMemberRating[] // toutes les notes du groupe, propriétaire et visiteur compris
}

/** Séances notées par `profileId`, avec les notes du groupe et celle du visiteur. */
export async function getProfileRatings(
  supabase: SupabaseClient,
  profileId: string,
  viewerId: string
): Promise<RatedSeance[]> {
  const { data: own } = await supabase
    .from('movie_ratings')
    .select('movie_id, rating, title, poster_url, seance_at')
    .eq('user_id', profileId)
    .order('seance_at', { ascending: false, nullsFirst: false })

  if (!own?.length) return []

  const movieIds = own.map((r) => r.movie_id as string)
  const { data: all } = await supabase
    .from('movie_ratings')
    .select('movie_id, user_id, rating')
    .in('movie_id', movieIds)

  const userIds = Array.from(new Set((all ?? []).map((r) => r.user_id as string)))
  const { data: profiles } = await supabase.from('profiles').select('id, pseudo, avatar_url').in('id', userIds)
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]))

  return own.map((r) => {
    const rows = (all ?? []).filter((a) => a.movie_id === r.movie_id)
    const members = rows.map((a) => {
      const p = byId.get(a.user_id as string)
      return {
        userId: a.user_id as string,
        pseudo: (p?.pseudo as string) ?? '?',
        avatarUrl: (p?.avatar_url as string | null) ?? null,
        rating: Number(a.rating),
      }
    })
    const viewer = rows.find((a) => a.user_id === viewerId)
    return {
      movieId: r.movie_id as string,
      title: r.title as string,
      posterUrl: (r.poster_url as string | null) ?? null,
      dateLabel: formatSeanceDate(r.seance_at as string | null),
      monthLabel: formatMonthLabel(r.seance_at as string | null),
      ownerRating: Number(r.rating),
      viewerRating: viewer ? Number(viewer.rating) : null,
      members,
    }
  })
}
