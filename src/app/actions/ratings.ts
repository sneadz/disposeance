'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import { isValidRating } from '@/lib/ratings'

/**
 * Crée ou modifie la note de l'utilisateur pour une séance.
 * - Note existante : simple mise à jour (fonctionne même si le film a été supprimé depuis).
 * - Première note : on vérifie que la séance est passée, non annulée, et que l'utilisateur y participait,
 *   puis on enregistre un instantané du film (titre, affiche, date).
 */
export async function rateMovieAction(movieId: string, rating: number) {
  if (!isValidRating(rating)) return { error: 'Note invalide' }

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return { error: 'Non authentifié' }

  const { data: updated, error: updError } = await supabase
    .from('movie_ratings')
    .update({ rating, updated_at: new Date().toISOString() })
    .eq('movie_id', movieId)
    .eq('user_id', user.id)
    .select('id')
  if (updError) return { error: updError.message }

  if (!updated?.length) {
    const { data: movie } = await supabase
      .from('movies')
      .select('title, poster_url, status, participant_ids, final_showtime_id, rating_cancelled_at')
      .eq('id', movieId)
      .single()
    if (!movie || movie.status !== 'closed' || !movie.final_showtime_id) return { error: 'Séance introuvable' }
    if (movie.rating_cancelled_at) return { error: 'Notation annulée pour cette séance' }
    if (!movie.participant_ids?.includes(user.id)) return { error: 'Non autorisé' }

    const { data: showtime } = await supabase
      .from('showtimes')
      .select('datetime')
      .eq('id', movie.final_showtime_id)
      .single()
    if (!showtime || new Date(showtime.datetime) > new Date()) return { error: 'La séance n\'a pas encore eu lieu' }

    const { error: insError } = await supabase.from('movie_ratings').insert({
      movie_id: movieId,
      user_id: user.id,
      rating,
      title: movie.title,
      poster_url: movie.poster_url,
      seance_at: showtime.datetime,
    })
    if (insError) return { error: insError.message }
  }

  revalidatePath('/')
  revalidatePath('/profile')
  return { error: null }
}

/** Admin : le groupe n'est finalement pas allé à la séance. Supprime les notes de tout le monde. */
export async function cancelRatingAction(movieId: string) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return { error: 'Non authentifié' }

  const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', user.id).single()
  if (!profile?.is_admin) return { error: 'Accès refusé' }

  const { error: delError } = await supabase.from('movie_ratings').delete().eq('movie_id', movieId)
  if (delError) return { error: delError.message }

  const { error: updError } = await supabase
    .from('movies')
    .update({ rating_cancelled_at: new Date().toISOString() })
    .eq('id', movieId)
  if (updError) return { error: updError.message }

  revalidatePath('/')
  revalidatePath('/profile')
  return { error: null }
}
