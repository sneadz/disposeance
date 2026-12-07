'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { createBrowserClient } from '@supabase/ssr'
import { Film, Check } from 'lucide-react'
import Badge from '@/components/ui/Badge'
import BottomSheet from '@/components/ui/BottomSheet'
import DayVoting from './DayVoting'
import TimeVoting from './TimeVoting'
import DeleteMovieButton from './DeleteMovieButton'
import { getPosterUrl } from '@/lib/tmdb/api'

const STATUS = {
  picking_days:  { label: 'Vote des jours',    status: 'pending' as const },
  picking_times: { label: 'Vote des horaires', status: 'pending' as const },
  closed:        { label: 'Séance confirmée',  status: 'closed' as const },
}

interface Movie {
  id: string
  title: string
  poster_url: string | null
  status: string
  participant_ids: string[] | null
}

export default function MovieVoteSheet({
  movie,
  userId,
  isAdmin,
}: {
  movie: Movie
  userId: string
  isAdmin: boolean
}) {
  const [open, setOpen] = useState(false)
  const [hasVoted, setHasVoted] = useState<boolean | null>(null)

  const participantIds = movie.participant_ids ?? []
  const participantCount = participantIds.length
  const isParticipant = participantIds.includes(userId)
  const s = STATUS[movie.status as keyof typeof STATUS] ?? STATUS.picking_days

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  useEffect(() => {
    if (!isParticipant) return
    if (movie.status === 'picking_days') {
      supabase
        .from('day_votes')
        .select('id', { count: 'exact', head: true })
        .eq('movie_id', movie.id)
        .eq('user_id', userId)
        .eq('available', true)
        .then(({ count }) => setHasVoted((count ?? 0) > 0))
    } else if (movie.status === 'picking_times') {
      supabase
        .from('showtimes')
        .select('id')
        .eq('movie_id', movie.id)
        .then(({ data: showtimes }) => {
          const ids = (showtimes ?? []).map(st => st.id)
          if (!ids.length) { setHasVoted(false); return }
          supabase
            .from('time_votes')
            .select('showtime_id', { count: 'exact', head: true })
            .in('showtime_id', ids)
            .eq('user_id', userId)
            .eq('available', true)
            .then(({ count }) => setHasVoted((count ?? 0) > 0))
        })
    }
  }, [movie.id, movie.status, userId, isParticipant])

  const cardBody = (
    <>
      <div className="relative w-[76px] flex-shrink-0 m-2.5 rounded-xl overflow-hidden bg-surface-raised shadow-lg">
        {movie.poster_url ? (
          <Image
            src={getPosterUrl(movie.poster_url, 'w200')!}
            alt={movie.title}
            fill
            sizes="76px"
            priority
            className="object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Film className="w-6 h-6 text-ink-faint" />
          </div>
        )}
      </div>
      <div className="relative flex flex-col justify-center gap-1.5 px-3.5 py-3 flex-grow min-w-0">
        <Badge status={s.status} className="self-start">{s.label}</Badge>
        <h3 className="font-bold text-base text-ink leading-snug line-clamp-2 pr-6">{movie.title}</h3>
        <p className="text-xs flex items-center gap-1">
          {movie.status === 'closed'
            ? <span className="text-ink-faint">Voir la séance →</span>
            : hasVoted
              ? <span className="text-success flex items-center gap-1"><Check className="w-3 h-3" />Voté</span>
              : isParticipant
                ? <span className="text-accent">Vote en attente</span>
                : <span className="text-ink-faint">Voir les votes</span>
          }
        </p>
      </div>
    </>
  )

  if (movie.status === 'closed') {
    return (
      <div className="relative group h-[104px] rounded-2xl bg-surface overflow-hidden shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] active:scale-[0.99] transition-transform">
        <Link href={`/movies/${movie.id}`} className="absolute inset-0 flex items-stretch text-ink">
          {cardBody}
        </Link>
        {isAdmin && (
          <div className="absolute top-2.5 right-2.5 z-10" onClick={e => e.stopPropagation()}>
            <DeleteMovieButton movieId={movie.id} movieTitle={movie.title} />
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <div
        onClick={() => setOpen(true)}
        className="relative group h-[104px] rounded-2xl bg-surface overflow-hidden shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] active:scale-[0.99] transition-transform cursor-pointer"
      >
        <div className="absolute inset-0 flex items-stretch text-ink">
          {cardBody}
        </div>
        {isAdmin && (
          <div className="absolute top-2.5 right-2.5 z-10" onClick={e => e.stopPropagation()}>
            <DeleteMovieButton movieId={movie.id} movieTitle={movie.title} />
          </div>
        )}
      </div>

      <BottomSheet open={open} onClose={() => setOpen(false)}>
        {movie.status === 'picking_days' && (
          <DayVoting
            movieId={movie.id}
            userId={userId}
            isAdmin={isAdmin}
            participantCount={participantCount}
            isParticipant={isParticipant}
            onVoteConfirmed={() => setHasVoted(true)}
          />
        )}
        {movie.status === 'picking_times' && (
          <TimeVoting
            movieId={movie.id}
            userId={userId}
            isAdmin={isAdmin}
            participantCount={participantCount}
            isParticipant={isParticipant}
            onVoteConfirmed={() => setHasVoted(true)}
          />
        )}
      </BottomSheet>
    </>
  )
}
