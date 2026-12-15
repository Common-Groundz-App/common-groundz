/**
 * Phase 3C Stage 2 — curated tag vocabularies.
 *
 * Pure data. The single source of truth for the shipped vocabularies, and the
 * implementation of the FROZEN specification in
 * `docs/phase-3b-tag-vocabularies.md`. A registry lint test parses that document
 * and asserts this file matches it exactly (ids, sentiments and per-type counts).
 * Divergence is an implementation bug here, never a licence to edit the doc.
 *
 * Rules carried from the frozen spec:
 * - `value` is the STORED code and is immutable once shipped. Labels and emojis
 *   are presentation and may be reworded without a data migration.
 * - `sentiment` is registry metadata ONLY. It is never persisted.
 * - Tag identity is composite: `(type, field id, tag id)`. The same string in two
 *   vocabularies is two distinct tags.
 * - `food` has no generic `stood_out`; the existing Food Tags already are it.
 */

export type TagSentiment = 'positive' | 'neutral' | 'negative';

export interface CuratedTag {
  /** Stored code. Immutable. */
  value: string;
  label: string;
  emoji: string;
  /** Registry metadata only — never persisted. */
  sentiment: TagSentiment;
  /**
   * Phase 13 Step 3C.1 — when set, the tag is part of the full vocabulary
   * (recognised, labelled, aggregated) but is only OFFERED as a suggestion when
   * this questionnaire profile is active. Never persisted.
   */
  profile?: string;
}

export interface CuratedTagLimits {
  maxCombined: number;
  maxCustom: number;
  maxCustomLength: number;
}

/**
 * Default selection caps for `CuratedTagSelector` (still used by `best_for`).
 * `FoodTagSelector` is exempt.
 */
export const CURATED_TAG_LIMITS: CuratedTagLimits = {
  maxCombined: 5,
  maxCustom: 5,
  maxCustomLength: 40,
};

/** Phase 4B.1 — `stood_out` lets every one of its 5 slots be custom. */
export const STOOD_OUT_TAG_LIMITS: CuratedTagLimits = {
  maxCombined: 5,
  maxCustom: 5,
  maxCustomLength: 40,
};

const STOOD_OUT_PLACE: readonly CuratedTag[] = [
  { value: 'great_ambience', label: 'Great ambience', emoji: '🕯️', sentiment: 'positive' },
  { value: 'good_service', label: 'Good service', emoji: '🙌', sentiment: 'positive' },
  { value: 'very_clean', label: 'Very clean', emoji: '✨', sentiment: 'positive' },
  { value: 'convenient_location', label: 'Convenient location', emoji: '📍', sentiment: 'positive' },
  { value: 'good_value', label: 'Good value', emoji: '💰', sentiment: 'positive' },
  { value: 'helpful_staff', label: 'Helpful staff', emoji: '💡', sentiment: 'positive' },
  { value: 'quiet', label: 'Quiet', emoji: '🤫', sentiment: 'neutral' },
  { value: 'crowded', label: 'Crowded', emoji: '👥', sentiment: 'neutral' },
  { value: 'hard_to_find', label: 'Hard to find', emoji: '🧭', sentiment: 'negative' },
  { value: 'long_wait', label: 'Long wait', emoji: '⏳', sentiment: 'negative' },
  { value: 'overpriced', label: 'Overpriced', emoji: '💸', sentiment: 'negative' },
  { value: 'poor_upkeep', label: 'Poorly maintained', emoji: '🧹', sentiment: 'negative' },
  { value: 'unhelpful_service', label: 'Unhelpful service', emoji: '🙃', sentiment: 'negative' },
];

const STOOD_OUT_PRODUCT: readonly CuratedTag[] = [
  { value: 'solid_build', label: 'Solid build', emoji: '🔨', sentiment: 'positive' },
  { value: 'easy_to_use', label: 'Easy to use', emoji: '👌', sentiment: 'positive' },
  { value: 'works_as_described', label: 'Works as described', emoji: '✅', sentiment: 'positive' },
  { value: 'durable', label: 'Durable', emoji: '🛡️', sentiment: 'positive' },
  { value: 'great_design', label: 'Great design', emoji: '🎨', sentiment: 'positive' },
  { value: 'packaging', label: 'Packaging', emoji: '📦', sentiment: 'neutral' },
  { value: 'learning_curve', label: 'Takes getting used to', emoji: '📈', sentiment: 'neutral' },
  { value: 'bulky', label: 'Bulky', emoji: '🧱', sentiment: 'neutral' },
  { value: 'stopped_working', label: 'Stopped working', emoji: '💥', sentiment: 'negative' },
  { value: 'flimsy', label: 'Feels flimsy', emoji: '🥀', sentiment: 'negative' },
  { value: 'not_as_described', label: 'Not as described', emoji: '❓', sentiment: 'negative' },
  { value: 'hard_to_clean', label: 'Hard to clean', emoji: '🧼', sentiment: 'negative' },
];

const STOOD_OUT_BRAND: readonly CuratedTag[] = [
  { value: 'consistent_quality', label: 'Consistent quality', emoji: '🎯', sentiment: 'positive' },
  { value: 'good_support', label: 'Good support', emoji: '🎧', sentiment: 'positive' },
  { value: 'honest_claims', label: 'Honest claims', emoji: '🤝', sentiment: 'positive' },
  { value: 'easy_returns', label: 'Easy returns', emoji: '↩️', sentiment: 'positive' },
  { value: 'wide_range', label: 'Wide range', emoji: '🧺', sentiment: 'positive' },
  { value: 'premium_pricing', label: 'Premium pricing', emoji: '💎', sentiment: 'neutral' },
  { value: 'limited_range', label: 'Limited range', emoji: '📉', sentiment: 'negative' },
  { value: 'inconsistent_quality', label: 'Inconsistent quality', emoji: '🎲', sentiment: 'negative' },
  { value: 'slow_support', label: 'Slow support', emoji: '🐢', sentiment: 'negative' },
  { value: 'misleading_claims', label: 'Misleading claims', emoji: '🚩', sentiment: 'negative' },
];

const STOOD_OUT_MOVIE: readonly CuratedTag[] = [
  { value: 'compelling_story', label: 'Compelling story', emoji: '📖', sentiment: 'positive' },
  { value: 'strong_acting', label: 'Strong acting', emoji: '🎭', sentiment: 'positive' },
  { value: 'striking_cinematography', label: 'Striking cinematography', emoji: '🎥', sentiment: 'positive' },
  { value: 'great_soundtrack', label: 'Great soundtrack', emoji: '🎵', sentiment: 'positive' },
  { value: 'strong_direction', label: 'Strong direction', emoji: '🎬', sentiment: 'positive' },
  { value: 'strong_ending', label: 'Strong ending', emoji: '🏁', sentiment: 'positive' },
  { value: 'memorable_visuals', label: 'Memorable visuals', emoji: '🖼️', sentiment: 'positive' },
  { value: 'slow_pacing', label: 'Slow pacing', emoji: '🐢', sentiment: 'neutral' },
  { value: 'heavy_themes', label: 'Heavy themes', emoji: '🌧️', sentiment: 'neutral' },
  { value: 'predictable', label: 'Predictable', emoji: '🔮', sentiment: 'negative' },
  { value: 'weak_writing', label: 'Weak writing', emoji: '✍️', sentiment: 'negative' },
  { value: 'overhyped', label: 'Overhyped', emoji: '📣', sentiment: 'negative' },
];

const STOOD_OUT_TV_SHOW: readonly CuratedTag[] = [
  { value: 'compelling_story', label: 'Compelling story', emoji: '📖', sentiment: 'positive' },
  { value: 'strong_acting', label: 'Strong acting', emoji: '🎭', sentiment: 'positive' },
  { value: 'binge_worthy', label: 'Binge-worthy', emoji: '🍿', sentiment: 'positive' },
  { value: 'strong_start', label: 'Strong start', emoji: '🚀', sentiment: 'positive' },
  { value: 'strong_finish', label: 'Sticks the landing', emoji: '🏁', sentiment: 'positive' },
  { value: 'slow_burn', label: 'Slow burn', emoji: '🕯️', sentiment: 'neutral' },
  { value: 'episodic', label: 'Watch in any order', emoji: '🔀', sentiment: 'neutral' },
  { value: 'heavy_themes', label: 'Heavy themes', emoji: '🌧️', sentiment: 'neutral' },
  { value: 'filler_episodes', label: 'Filler episodes', emoji: '🧵', sentiment: 'negative' },
  { value: 'drops_off_later', label: 'Drops off later', emoji: '📉', sentiment: 'negative' },
  { value: 'unresolved_ending', label: 'Unresolved ending', emoji: '❔', sentiment: 'negative' },
];

const STOOD_OUT_BOOK: readonly CuratedTag[] = [
  { value: 'strong_writing', label: 'Strong writing', emoji: '✍️', sentiment: 'positive' },
  { value: 'memorable_characters', label: 'Memorable characters', emoji: '🧑‍🤝‍🧑', sentiment: 'positive' },
  { value: 'insightful', label: 'Insightful', emoji: '💡', sentiment: 'positive' },
  { value: 'practical', label: 'Practical', emoji: '🛠️', sentiment: 'positive' },
  { value: 'hard_to_put_down', label: 'Hard to put down', emoji: '🔖', sentiment: 'positive' },
  { value: 'dense', label: 'Dense', emoji: '🧱', sentiment: 'neutral' },
  { value: 'long', label: 'Long', emoji: '📚', sentiment: 'neutral' },
  { value: 'technical', label: 'Technical', emoji: '🔬', sentiment: 'neutral' },
  { value: 'repetitive', label: 'Repetitive', emoji: '🔁', sentiment: 'negative' },
  { value: 'thin_on_substance', label: 'Thin on substance', emoji: '🫧', sentiment: 'negative' },
  { value: 'dated', label: 'Dated', emoji: '🕰️', sentiment: 'negative' },
];

const STOOD_OUT_GAME: readonly CuratedTag[] = [
  { value: 'engaging_gameplay', label: 'Engaging gameplay', emoji: '🎮', sentiment: 'positive' },
  { value: 'compelling_story', label: 'Compelling story', emoji: '📖', sentiment: 'positive' },
  { value: 'striking_visuals', label: 'Striking visuals', emoji: '🖼️', sentiment: 'positive' },
  { value: 'great_sound_design', label: 'Great sound design', emoji: '🎧', sentiment: 'positive' },
  { value: 'replayable', label: 'Replayable', emoji: '🔄', sentiment: 'positive' },
  { value: 'great_with_friends', label: 'Great with friends', emoji: '🧑‍🤝‍🧑', sentiment: 'positive' },
  { value: 'challenging', label: 'Challenging', emoji: '⚔️', sentiment: 'neutral' },
  { value: 'long_playtime', label: 'Long playtime', emoji: '⏱️', sentiment: 'neutral' },
  { value: 'steep_learning_curve', label: 'Steep learning curve', emoji: '📈', sentiment: 'neutral' },
  { value: 'buggy', label: 'Buggy', emoji: '🐛', sentiment: 'negative' },
  { value: 'grindy', label: 'Grindy', emoji: '⛏️', sentiment: 'negative' },
  { value: 'aggressive_monetisation', label: 'Pushy purchases', emoji: '💳', sentiment: 'negative' },
];

const STOOD_OUT_APP: readonly CuratedTag[] = [
  { value: 'easy_to_use', label: 'Easy to use', emoji: '👌', sentiment: 'positive' },
  { value: 'fast', label: 'Fast', emoji: '⚡', sentiment: 'positive' },
  { value: 'reliable', label: 'Reliable', emoji: '🛡️', sentiment: 'positive' },
  { value: 'good_design', label: 'Good design', emoji: '🎨', sentiment: 'positive' },
  { value: 'offline_support', label: 'Works offline', emoji: '📴', sentiment: 'positive' },
  { value: 'syncs_well', label: 'Syncs well', emoji: '🔄', sentiment: 'positive' },
  { value: 'feature_heavy', label: 'Feature-heavy', emoji: '🧰', sentiment: 'neutral' },
  { value: 'subscription_required', label: 'Subscription required', emoji: '🔐', sentiment: 'neutral' },
  { value: 'buggy', label: 'Buggy', emoji: '🐛', sentiment: 'negative' },
  { value: 'too_many_ads', label: 'Too many ads', emoji: '📢', sentiment: 'negative' },
  { value: 'battery_drain', label: 'Battery drain', emoji: '🔋', sentiment: 'negative' },
  { value: 'privacy_concerns', label: 'Privacy concerns', emoji: '🕵️', sentiment: 'negative' },
];

const STOOD_OUT_COURSE: readonly CuratedTag[] = [
  { value: 'clear_teaching', label: 'Clear teaching', emoji: '🧑‍🏫', sentiment: 'positive' },
  { value: 'well_structured', label: 'Well structured', emoji: '🧱', sentiment: 'positive' },
  { value: 'hands_on', label: 'Hands-on', emoji: '🛠️', sentiment: 'positive' },
  { value: 'good_materials', label: 'Good materials', emoji: '📄', sentiment: 'positive' },
  { value: 'responsive_instructor', label: 'Responsive instructor', emoji: '💬', sentiment: 'positive' },
  { value: 'fast_paced', label: 'Fast-paced', emoji: '🏃', sentiment: 'neutral' },
  { value: 'theory_heavy', label: 'Theory-heavy', emoji: '📐', sentiment: 'neutral' },
  { value: 'needs_prior_knowledge', label: 'Needs prior knowledge', emoji: '🔑', sentiment: 'neutral' },
  { value: 'outdated_content', label: 'Outdated content', emoji: '🕰️', sentiment: 'negative' },
  { value: 'shallow_coverage', label: 'Shallow coverage', emoji: '🫧', sentiment: 'negative' },
  { value: 'poor_audio_video', label: 'Poor audio/video', emoji: '🔇', sentiment: 'negative' },
];

const STOOD_OUT_SERVICE: readonly CuratedTag[] = [
  { value: 'on_time', label: 'On time', emoji: '⏰', sentiment: 'positive' },
  { value: 'quality_work', label: 'Quality work', emoji: '🏅', sentiment: 'positive' },
  { value: 'clear_pricing', label: 'Clear pricing', emoji: '🧾', sentiment: 'positive' },
  { value: 'good_communication', label: 'Good communication', emoji: '💬', sentiment: 'positive' },
  { value: 'left_it_tidy', label: 'Left it tidy', emoji: '🧽', sentiment: 'positive' },
  { value: 'easy_to_book', label: 'Easy to book', emoji: '📅', sentiment: 'positive' },
  { value: 'limited_availability', label: 'Limited availability', emoji: '🗓️', sentiment: 'neutral' },
  { value: 'delayed', label: 'Delayed', emoji: '🐌', sentiment: 'negative' },
  { value: 'surprise_charges', label: 'Surprise charges', emoji: '💸', sentiment: 'negative' },
  { value: 'rushed_work', label: 'Rushed work', emoji: '🌀', sentiment: 'negative' },
  { value: 'had_to_follow_up', label: 'Had to chase them', emoji: '🔁', sentiment: 'negative' },
];

const STOOD_OUT_PROFESSIONAL: readonly CuratedTag[] = [
  { value: 'knowledgeable', label: 'Knowledgeable', emoji: '💡', sentiment: 'positive' },
  { value: 'listens_well', label: 'Listens well', emoji: '👂', sentiment: 'positive' },
  { value: 'explains_clearly', label: 'Explains clearly', emoji: '🗣️', sentiment: 'positive' },
  { value: 'responsive', label: 'Responsive', emoji: '⚡', sentiment: 'positive' },
  { value: 'thorough', label: 'Thorough', emoji: '🔍', sentiment: 'positive' },
  { value: 'respects_time', label: 'Respects your time', emoji: '⏰', sentiment: 'positive' },
  { value: 'direct_style', label: 'Very direct', emoji: '➡️', sentiment: 'neutral' },
  { value: 'hard_to_book', label: 'Hard to book', emoji: '🗓️', sentiment: 'negative' },
  { value: 'slow_to_respond', label: 'Slow to respond', emoji: '🐢', sentiment: 'negative' },
  { value: 'unclear_communication', label: 'Unclear communication', emoji: '🌫️', sentiment: 'negative' },
  { value: 'didnt_follow_through', label: "Didn't follow through", emoji: '📆', sentiment: 'negative' },
];

const STOOD_OUT_EVENT: readonly CuratedTag[] = [
  { value: 'great_atmosphere', label: 'Great atmosphere', emoji: '🎉', sentiment: 'positive' },
  { value: 'well_organised', label: 'Well organised', emoji: '🗂️', sentiment: 'positive' },
  { value: 'good_venue', label: 'Good venue', emoji: '🏟️', sentiment: 'positive' },
  { value: 'good_lineup', label: 'Good lineup', emoji: '🎤', sentiment: 'positive' },
  { value: 'worth_the_price', label: 'Worth the price', emoji: '💰', sentiment: 'positive' },
  { value: 'loud', label: 'Loud', emoji: '🔊', sentiment: 'neutral' },
  { value: 'crowded', label: 'Crowded', emoji: '👥', sentiment: 'neutral' },
  { value: 'long_day', label: 'Long day', emoji: '🕗', sentiment: 'neutral' },
  { value: 'long_queues', label: 'Long queues', emoji: '⏳', sentiment: 'negative' },
  { value: 'poor_sound', label: 'Poor sound', emoji: '🔇', sentiment: 'negative' },
  { value: 'overpriced_extras', label: 'Overpriced extras', emoji: '💸', sentiment: 'negative' },
];

const STOOD_OUT_EXPERIENCE: readonly CuratedTag[] = [
  { value: 'memorable', label: 'Memorable', emoji: '🌟', sentiment: 'positive' },
  { value: 'well_organised', label: 'Well organised', emoji: '🧭', sentiment: 'positive' },
  { value: 'felt_safe', label: 'Felt safe', emoji: '🦺', sentiment: 'positive' },
  { value: 'scenic', label: 'Scenic', emoji: '🏞️', sentiment: 'positive' },
  { value: 'worth_the_price', label: 'Worth the price', emoji: '💰', sentiment: 'positive' },
  { value: 'physically_demanding', label: 'Physically demanding', emoji: '🥵', sentiment: 'neutral' },
  { value: 'weather_dependent', label: 'Weather dependent', emoji: '🌦️', sentiment: 'neutral' },
  { value: 'long_travel', label: 'Long travel to get there', emoji: '🚌', sentiment: 'neutral' },
  { value: 'rushed', label: 'Felt rushed', emoji: '⏩', sentiment: 'negative' },
  { value: 'touristy', label: 'Very touristy', emoji: '🎟️', sentiment: 'negative' },
  { value: 'poorly_run', label: 'Poorly run', emoji: '🌀', sentiment: 'negative' },
];

const STOOD_OUT_OTHERS: readonly CuratedTag[] = [
  { value: 'high_quality', label: 'High quality', emoji: '🏅', sentiment: 'positive' },
  { value: 'good_value', label: 'Good value', emoji: '💰', sentiment: 'positive' },
  { value: 'easy_to_use', label: 'Easy to use', emoji: '👌', sentiment: 'positive' },
  { value: 'good_support', label: 'Good support', emoji: '🎧', sentiment: 'positive' },
  { value: 'as_described', label: 'As described', emoji: '✅', sentiment: 'positive' },
  { value: 'niche', label: 'Niche', emoji: '🔎', sentiment: 'neutral' },
  { value: 'takes_effort', label: 'Takes effort', emoji: '🧗', sentiment: 'neutral' },
  { value: 'overpriced', label: 'Overpriced', emoji: '💸', sentiment: 'negative' },
  { value: 'unreliable', label: 'Unreliable', emoji: '⚠️', sentiment: 'negative' },
];

const BEST_FOR_PLACE: readonly CuratedTag[] = [
  { value: 'solo', label: 'Solo', emoji: '🚶', sentiment: 'neutral' },
  { value: 'couples', label: 'Couples', emoji: '💞', sentiment: 'neutral' },
  { value: 'family', label: 'Family', emoji: '👨‍👩‍👧', sentiment: 'neutral' },
  { value: 'friends', label: 'Friends', emoji: '🧑‍🤝‍🧑', sentiment: 'neutral' },
  { value: 'kids', label: 'Kids', emoji: '🧒', sentiment: 'neutral' },
  { value: 'work', label: 'Working', emoji: '💻', sentiment: 'neutral' },
  { value: 'celebrations', label: 'Celebrations', emoji: '🎂', sentiment: 'neutral' },
  { value: 'quick_stop', label: 'A quick stop', emoji: '⏱️', sentiment: 'neutral' },
];

const BEST_FOR_COURSE: readonly CuratedTag[] = [
  { value: 'complete_beginners', label: 'Complete beginners', emoji: '🌱', sentiment: 'neutral' },
  { value: 'some_experience', label: 'Some experience', emoji: '📗', sentiment: 'neutral' },
  { value: 'advanced', label: 'Advanced learners', emoji: '🎓', sentiment: 'neutral' },
  { value: 'career_switchers', label: 'Career switchers', emoji: '🔀', sentiment: 'neutral' },
  { value: 'interview_prep', label: 'Interview prep', emoji: '🎯', sentiment: 'neutral' },
  { value: 'refresher', label: 'A refresher', emoji: '🔁', sentiment: 'neutral' },
];


/** Phase 5B — Best For starter suggestions for the remaining 13 types. */
const BEST_FOR_MOVIE: readonly CuratedTag[] = [
  { value: 'movie_night', label: 'Movie night', emoji: '🍿', sentiment: 'neutral' },
  { value: 'date_night', label: 'Date night', emoji: '💞', sentiment: 'neutral' },
  { value: 'family_viewing', label: 'Family viewing', emoji: '👨‍👩‍👧', sentiment: 'neutral' },
  { value: 'deep_thinkers', label: 'Deep thinkers', emoji: '🧠', sentiment: 'neutral' },
  { value: 'thrill_seekers', label: 'Thrill seekers', emoji: '⚡', sentiment: 'neutral' },
  { value: 'solo_watch', label: 'Solo watch', emoji: '🎧', sentiment: 'neutral' },
];
const BEST_FOR_TV_SHOW: readonly CuratedTag[] = [
  { value: 'binge_watching', label: 'Binge watching', emoji: '📺', sentiment: 'neutral' },
  { value: 'casual_watching', label: 'Casual watching', emoji: '🛋️', sentiment: 'neutral' },
  { value: 'watching_together', label: 'Watching together', emoji: '🧑‍🤝‍🧑', sentiment: 'neutral' },
  { value: 'mystery_plot_lovers', label: 'Mystery & plot lovers', emoji: '🕵️', sentiment: 'neutral' },
  { value: 'background_viewing', label: 'Background viewing', emoji: '🎶', sentiment: 'neutral' },
  { value: 'solo_watch', label: 'Solo watch', emoji: '🎧', sentiment: 'neutral' },
];
const BEST_FOR_BOOK: readonly CuratedTag[] = [
  { value: 'beginners', label: 'Beginners', emoji: '🌱', sentiment: 'neutral' },
  { value: 'deep_dive', label: 'Deep dive', emoji: '🔍', sentiment: 'neutral' },
  { value: 'quick_read', label: 'Quick / travel read', emoji: '✈️', sentiment: 'neutral' },
  { value: 'professionals', label: 'Professionals', emoji: '💼', sentiment: 'neutral' },
  { value: 'weekend_reading', label: 'Weekend reading', emoji: '☕', sentiment: 'neutral' },
  { value: 'book_clubs', label: 'Book clubs', emoji: '📚', sentiment: 'neutral' },
];
const BEST_FOR_GAME: readonly CuratedTag[] = [
  { value: 'playing_with_friends', label: 'Playing with friends', emoji: '🧑‍🤝‍🧑', sentiment: 'neutral' },
  { value: 'solo_play', label: 'Solo play', emoji: '🎮', sentiment: 'neutral' },
  { value: 'casual_sessions', label: 'Casual sessions', emoji: '🛋️', sentiment: 'neutral' },
  { value: 'competitive_players', label: 'Competitive players', emoji: '🏆', sentiment: 'neutral' },
  { value: 'story_lovers', label: 'Story lovers', emoji: '📖', sentiment: 'neutral' },
  { value: 'quick_sessions', label: 'Quick sessions', emoji: '⏱️', sentiment: 'neutral' },
];
const BEST_FOR_APP: readonly CuratedTag[] = [
  { value: 'daily_productivity', label: 'Daily productivity', emoji: '✅', sentiment: 'neutral' },
  { value: 'team_collaboration', label: 'Team collaboration', emoji: '👥', sentiment: 'neutral' },
  { value: 'beginners', label: 'Beginners', emoji: '🌱', sentiment: 'neutral' },
  { value: 'power_users', label: 'Power users', emoji: '⚡', sentiment: 'neutral' },
  { value: 'on_the_go', label: 'On the go', emoji: '📱', sentiment: 'neutral' },
  { value: 'focused_tasks', label: 'Focused tasks', emoji: '🎯', sentiment: 'neutral' },
];
const BEST_FOR_FOOD: readonly CuratedTag[] = [
  { value: 'sharing', label: 'Sharing', emoji: '🍽️', sentiment: 'neutral' },
  { value: 'quick_bite', label: 'Quick bite', emoji: '⏱️', sentiment: 'neutral' },
  { value: 'spice_lovers', label: 'Spice lovers', emoji: '🌶️', sentiment: 'neutral' },
  { value: 'health_conscious', label: 'Health conscious', emoji: '🥗', sentiment: 'neutral' },
  { value: 'late_night_cravings', label: 'Late night cravings', emoji: '🌙', sentiment: 'neutral' },
  { value: 'family_meals', label: 'Family meals', emoji: '👨‍👩‍👧', sentiment: 'neutral' },
];
const BEST_FOR_PRODUCT: readonly CuratedTag[] = [
  { value: 'active_fitness', label: 'Active & fitness', emoji: '🏃', sentiment: 'neutral' },
  { value: 'travel_commute', label: 'Travel & commute', emoji: '🧳', sentiment: 'neutral' },
  { value: 'everyday_home', label: 'Everyday home use', emoji: '🏠', sentiment: 'neutral' },
  { value: 'work_office', label: 'Work & office', emoji: '💼', sentiment: 'neutral' },
  { value: 'gifting', label: 'Gifting', emoji: '🎁', sentiment: 'neutral' },
  { value: 'sensitive_gentle', label: 'Sensitive & gentle', emoji: '🌿', sentiment: 'neutral' },
];
const BEST_FOR_BRAND: readonly CuratedTag[] = [
  { value: 'budget_conscious', label: 'Budget conscious', emoji: '💰', sentiment: 'neutral' },
  { value: 'premium_luxury', label: 'Premium & luxury', emoji: '💎', sentiment: 'neutral' },
  { value: 'eco_sustainable', label: 'Eco & sustainable', emoji: '♻️', sentiment: 'neutral' },
  { value: 'gifts_occasions', label: 'Gifts & occasions', emoji: '🎁', sentiment: 'neutral' },
  { value: 'everyday_essentials', label: 'Everyday essentials', emoji: '🧺', sentiment: 'neutral' },
  { value: 'professional_workwear', label: 'Professional & workwear', emoji: '👔', sentiment: 'neutral' },
];
const BEST_FOR_EVENT: readonly CuratedTag[] = [
  { value: 'group_outings', label: 'Group outings', emoji: '🧑‍🤝‍🧑', sentiment: 'neutral' },
  { value: 'date_night', label: 'Date night', emoji: '💞', sentiment: 'neutral' },
  { value: 'family_friendly', label: 'Family friendly', emoji: '👨‍👩‍👧', sentiment: 'neutral' },
  { value: 'networking', label: 'Networking', emoji: '🤝', sentiment: 'neutral' },
  { value: 'solo_attendees', label: 'Solo attendees', emoji: '🚶', sentiment: 'neutral' },
  { value: 'celebrations', label: 'Celebrations', emoji: '🎉', sentiment: 'neutral' },
];
const BEST_FOR_EXPERIENCE: readonly CuratedTag[] = [
  { value: 'solo_adventures', label: 'Solo adventures', emoji: '🚶', sentiment: 'neutral' },
  { value: 'couples_dates', label: 'Couples & dates', emoji: '💞', sentiment: 'neutral' },
  { value: 'group_activities', label: 'Group activities', emoji: '🧑‍🤝‍🧑', sentiment: 'neutral' },
  { value: 'families_with_kids', label: 'Families with kids', emoji: '👨‍👩‍👧', sentiment: 'neutral' },
  { value: 'special_celebrations', label: 'Special celebrations', emoji: '🎉', sentiment: 'neutral' },
  { value: 'first_time_visitors', label: 'First-time visitors', emoji: '🧭', sentiment: 'neutral' },
];
const BEST_FOR_SERVICE: readonly CuratedTag[] = [
  { value: 'home_personal', label: 'Home & personal', emoji: '🏠', sentiment: 'neutral' },
  { value: 'small_businesses', label: 'Small businesses', emoji: '🏪', sentiment: 'neutral' },
  { value: 'fast_turnaround', label: 'Urgent / fast turnaround', emoji: '⚡', sentiment: 'neutral' },
  { value: 'long_term', label: 'Long-term / ongoing', emoji: '🔁', sentiment: 'neutral' },
  { value: 'budget_friendly', label: 'Budget friendly', emoji: '💰', sentiment: 'neutral' },
  { value: 'specialized_needs', label: 'Specialized needs', emoji: '🛠️', sentiment: 'neutral' },
];
const BEST_FOR_PROFESSIONAL: readonly CuratedTag[] = [
  { value: 'startups_founders', label: 'Startups & founders', emoji: '🚀', sentiment: 'neutral' },
  { value: 'small_businesses', label: 'Small businesses', emoji: '🏪', sentiment: 'neutral' },
  { value: 'enterprise_corporate', label: 'Enterprise & corporate', emoji: '🏢', sentiment: 'neutral' },
  { value: 'individuals_freelancers', label: 'Individuals & freelancers', emoji: '🧑‍💻', sentiment: 'neutral' },
  { value: 'fast_turnaround', label: 'Fast turnaround', emoji: '⚡', sentiment: 'neutral' },
  { value: 'complex_advisory', label: 'Complex advisory', emoji: '🧩', sentiment: 'neutral' },
];
const BEST_FOR_OTHERS: readonly CuratedTag[] = [
  { value: 'beginners', label: 'Beginners', emoji: '🌱', sentiment: 'neutral' },
  { value: 'professionals', label: 'Professionals', emoji: '💼', sentiment: 'neutral' },
  { value: 'everyday_use', label: 'Everyday use', emoji: '🗓️', sentiment: 'neutral' },
  { value: 'gifting', label: 'Gifting', emoji: '🎁', sentiment: 'neutral' },
  { value: 'quick_convenient', label: 'Quick & convenient', emoji: '⏱️', sentiment: 'neutral' },
  { value: 'niche_enthusiasts', label: 'Niche & enthusiasts', emoji: '🔎', sentiment: 'neutral' },
];

/**
 * Food observations (Phase 4B.3A). Explicit lists — food has no legacy
 * `stood_out` set. Separate from the untouched `FoodTagSelector` vocabulary.
 */
const LIKED_FOOD: readonly CuratedTag[] = [
  { value: 'great_taste', label: 'Great taste', emoji: '😋', sentiment: 'positive' },
  { value: 'fresh_ingredients', label: 'Fresh ingredients', emoji: '🥬', sentiment: 'positive' },
  { value: 'generous_portion', label: 'Generous portion', emoji: '🍽️', sentiment: 'positive' },
  { value: 'good_presentation', label: 'Good presentation', emoji: '✨', sentiment: 'positive' },
  { value: 'great_aroma', label: 'Great aroma', emoji: '👃', sentiment: 'positive' },
  { value: 'good_texture', label: 'Good texture', emoji: '🤌', sentiment: 'positive' },
];

const COULD_BE_BETTER_FOOD: readonly CuratedTag[] = [
  { value: 'too_salty', label: 'Too salty', emoji: '🧂', sentiment: 'negative' },
  { value: 'too_oily', label: 'Too oily', emoji: '🛢️', sentiment: 'negative' },
  { value: 'wrong_temperature', label: 'Wrong temperature', emoji: '🌡️', sentiment: 'negative' },
  { value: 'portion_too_small', label: 'Portion too small', emoji: '🤏', sentiment: 'negative' },
  { value: 'lacked_flavor', label: 'Lacked flavor', emoji: '😐', sentiment: 'negative' },
  { value: 'overcooked', label: 'Overcooked', emoji: '🔥', sentiment: 'negative' },
];

/**
 * Every curated vocabulary, keyed by tag-set name. `food` is deliberately ABSENT:
 * the existing `FoodTagSelector` owns its own 13-tag vocabulary and stays
 * regression-identical, exempt from the curated caps.
 */
/* ------------------------------------------------------------------ *
 * Phase 4B.2 — observation vocabularies (`liked` / `could_be_better`).
 *
 * Derived from the frozen `stood_out` lists by sentiment so stable ids keep one
 * meaning everywhere. Neutral tags appear in neither list. The legacy
 * `stood_out:*` vocabularies stay untouched for hydration/compatibility only.
 * ------------------------------------------------------------------ */

type ObservationType =
  | 'place' | 'product' | 'brand' | 'movie' | 'tv_show' | 'book' | 'game' | 'app'
  | 'course' | 'service' | 'professional' | 'event' | 'experience' | 'others';

const STOOD_OUT_BY_TYPE: Record<ObservationType, readonly CuratedTag[]> = {
  place: STOOD_OUT_PLACE,
  product: STOOD_OUT_PRODUCT,
  brand: STOOD_OUT_BRAND,
  movie: STOOD_OUT_MOVIE,
  tv_show: STOOD_OUT_TV_SHOW,
  book: STOOD_OUT_BOOK,
  game: STOOD_OUT_GAME,
  app: STOOD_OUT_APP,
  course: STOOD_OUT_COURSE,
  service: STOOD_OUT_SERVICE,
  professional: STOOD_OUT_PROFESSIONAL,
  event: STOOD_OUT_EVENT,
  experience: STOOD_OUT_EXPERIENCE,
  others: STOOD_OUT_OTHERS,
};

/** Approved Phase 4B.2 negative additions (new stable ids). */
const NEGATIVE_ADDITIONS: Partial<Record<ObservationType, readonly CuratedTag[]>> = {
  movie: [{ value: 'poor_pacing', label: 'Poor pacing', emoji: '🐌', sentiment: 'negative' }],
  tv_show: [{ value: 'poor_pacing', label: 'Poor pacing', emoji: '🐌', sentiment: 'negative' }],
  book: [{ value: 'hard_to_follow', label: 'Hard to follow', emoji: '🤯', sentiment: 'negative' }],
  game: [{ value: 'poor_controls', label: 'Poor controls', emoji: '🕹️', sentiment: 'negative' }],
  course: [{ value: 'unclear_explanations', label: 'Unclear explanations', emoji: '❓', sentiment: 'negative' }],
  professional: [
    { value: 'unprofessional_behavior', label: 'Unprofessional behavior', emoji: '⚠️', sentiment: 'negative' },
  ],
  event: [{ value: 'poor_organization', label: 'Poor organization', emoji: '📋', sentiment: 'negative' }],
  experience: [{ value: 'poor_value', label: 'Poor value', emoji: '💸', sentiment: 'negative' }],
  others: [{ value: 'poor_quality', label: 'Poor quality', emoji: '👎', sentiment: 'negative' }],
};

/**
 * Phase 13 Step 3C.1 — profile-only additions (new stable ids), appended after
 * the type-wide tags so existing ordinals never move. Each id must exist in the
 * database vocabulary before its profile is activated.
 */
const PROFILE_ADDITIONS: Partial<Record<ObservationType, readonly CuratedTag[]>> = {
  place: [
    { value: 'delicious_food', label: 'Delicious food', emoji: '😋', sentiment: 'positive', profile: 'dining' },
    { value: 'generous_portions', label: 'Generous portions', emoji: '🍽️', sentiment: 'positive', profile: 'dining' },
    { value: 'slow_service', label: 'Slow service', emoji: '🐢', sentiment: 'negative', profile: 'dining' },
    { value: 'bland_food', label: 'Bland food', emoji: '😐', sentiment: 'negative', profile: 'dining' },
    { value: 'small_portions', label: 'Small portions', emoji: '🤏', sentiment: 'negative', profile: 'dining' },
    // Phase 13 Step 3C.2 Checkpoint 2 — lodging (hotels and other stays).
    { value: 'comfortable_rooms', label: 'Comfortable rooms', emoji: '🛏️', sentiment: 'positive', profile: 'lodging' },
    { value: 'quiet_rooms', label: 'Quiet rooms', emoji: '🌙', sentiment: 'positive', profile: 'lodging' },
    { value: 'noisy_rooms', label: 'Noisy rooms', emoji: '🔊', sentiment: 'negative', profile: 'lodging' },
    { value: 'dated_facilities', label: 'Dated facilities', emoji: '🕰️', sentiment: 'negative', profile: 'lodging' },
    // Phase 13 Step 3C.3 Checkpoint 2 — parks and gardens (family id `outdoors`).
    // "Poor facilities" = amenities missing or not enough; "Poorly maintained"
    // (poor_upkeep) = what exists is neglected; "Dated facilities" = old-fashioned.
    { value: 'peaceful_atmosphere', label: 'Peaceful atmosphere', emoji: '🕊️', sentiment: 'positive', profile: 'outdoors' },
    { value: 'pleasant_greenery', label: 'Pleasant greenery', emoji: '🌳', sentiment: 'positive', profile: 'outdoors' },
    { value: 'too_crowded', label: 'Too crowded', emoji: '👥', sentiment: 'negative', profile: 'outdoors' },
    { value: 'poor_facilities', label: 'Poor facilities', emoji: '🚻', sentiment: 'negative', profile: 'outdoors' },
  ],
  // Phase 13 Step 3C.2 Checkpoint 1 — haircare products.
  product: [
    { value: 'gentle_on_scalp', label: 'Gentle on scalp', emoji: '🌿', sentiment: 'positive', profile: 'haircare' },
    { value: 'pleasant_fragrance', label: 'Pleasant fragrance', emoji: '🌸', sentiment: 'positive', profile: 'haircare' },
    { value: 'good_texture', label: 'Good texture', emoji: '🧴', sentiment: 'positive', profile: 'haircare' },
    { value: 'feels_drying', label: 'Feels drying', emoji: '🌵', sentiment: 'negative', profile: 'haircare' },
    { value: 'causes_buildup', label: 'Causes buildup', emoji: '🌫️', sentiment: 'negative', profile: 'haircare' },
    { value: 'overpowering_scent', label: 'Overpowering scent', emoji: '👃', sentiment: 'negative', profile: 'haircare' },
    { value: 'poor_packaging', label: 'Poor packaging', emoji: '📦', sentiment: 'negative', profile: 'haircare' },
    // Phase 13 Step 3C.3 Checkpoint 1 — skincare products (reuses four tags above).
    { value: 'gentle_on_skin', label: 'Gentle on skin', emoji: '🌿', sentiment: 'positive', profile: 'skincare' },
    { value: 'noticed_breakouts', label: 'Noticed breakouts', emoji: '💥', sentiment: 'negative', profile: 'skincare' },
    { value: 'feels_greasy', label: 'Feels greasy', emoji: '🛢️', sentiment: 'negative', profile: 'skincare' },
    { value: 'experienced_irritation', label: 'Experienced irritation', emoji: '⚡', sentiment: 'negative', profile: 'skincare' },
  ],
};

function profileAdditions(type: ObservationType, sentiment: TagSentiment): readonly CuratedTag[] {
  return (PROFILE_ADDITIONS[type] ?? []).filter((t) => t.sentiment === sentiment);
}

/** Presentation-only relabels; ids unchanged. */
const LABEL_OVERRIDES: Record<string, string> = { touristy: 'Too touristy' };

function relabel(tag: CuratedTag): CuratedTag {
  const label = LABEL_OVERRIDES[tag.value];
  return label ? { ...tag, label } : tag;
}

function likedFor(type: ObservationType): readonly CuratedTag[] {
  return [
    ...STOOD_OUT_BY_TYPE[type].filter((t) => t.sentiment === 'positive').map(relabel),
    ...profileAdditions(type, 'positive'),
  ];
}

function couldBeBetterFor(type: ObservationType): readonly CuratedTag[] {
  return [
    ...STOOD_OUT_BY_TYPE[type].filter((t) => t.sentiment === 'negative').map(relabel),
    ...(NEGATIVE_ADDITIONS[type] ?? []),
    ...profileAdditions(type, 'negative'),
  ];
}

/**
 * Every curated vocabulary, keyed by tag-set name. `food` is deliberately ABSENT:
 * the existing `FoodTagSelector` owns its own 13-tag vocabulary and stays
 * regression-identical, exempt from the curated caps.
 */
export const CURATED_TAG_VOCABULARIES = {
  'stood_out:place': STOOD_OUT_PLACE,
  'stood_out:product': STOOD_OUT_PRODUCT,
  'stood_out:brand': STOOD_OUT_BRAND,
  'stood_out:movie': STOOD_OUT_MOVIE,
  'stood_out:tv_show': STOOD_OUT_TV_SHOW,
  'stood_out:book': STOOD_OUT_BOOK,
  'stood_out:game': STOOD_OUT_GAME,
  'stood_out:app': STOOD_OUT_APP,
  'stood_out:course': STOOD_OUT_COURSE,
  'stood_out:service': STOOD_OUT_SERVICE,
  'stood_out:professional': STOOD_OUT_PROFESSIONAL,
  'stood_out:event': STOOD_OUT_EVENT,
  'stood_out:experience': STOOD_OUT_EXPERIENCE,
  'stood_out:others': STOOD_OUT_OTHERS,
  'best_for:place': BEST_FOR_PLACE,
  'best_for:course': BEST_FOR_COURSE,
  'best_for:movie': BEST_FOR_MOVIE,
  'best_for:tv_show': BEST_FOR_TV_SHOW,
  'best_for:book': BEST_FOR_BOOK,
  'best_for:game': BEST_FOR_GAME,
  'best_for:app': BEST_FOR_APP,
  'best_for:food': BEST_FOR_FOOD,
  'best_for:product': BEST_FOR_PRODUCT,
  'best_for:brand': BEST_FOR_BRAND,
  'best_for:event': BEST_FOR_EVENT,
  'best_for:experience': BEST_FOR_EXPERIENCE,
  'best_for:service': BEST_FOR_SERVICE,
  'best_for:professional': BEST_FOR_PROFESSIONAL,
  'best_for:others': BEST_FOR_OTHERS,
  'liked:place': likedFor('place'),
  'liked:product': likedFor('product'),
  'liked:brand': likedFor('brand'),
  'liked:movie': likedFor('movie'),
  'liked:tv_show': likedFor('tv_show'),
  'liked:book': likedFor('book'),
  'liked:game': likedFor('game'),
  'liked:app': likedFor('app'),
  'liked:course': likedFor('course'),
  'liked:service': likedFor('service'),
  'liked:professional': likedFor('professional'),
  'liked:event': likedFor('event'),
  'liked:experience': likedFor('experience'),
  'liked:others': likedFor('others'),
  'liked:food': LIKED_FOOD,
  'could_be_better:place': couldBeBetterFor('place'),
  'could_be_better:product': couldBeBetterFor('product'),
  'could_be_better:brand': couldBeBetterFor('brand'),
  'could_be_better:movie': couldBeBetterFor('movie'),
  'could_be_better:tv_show': couldBeBetterFor('tv_show'),
  'could_be_better:book': couldBeBetterFor('book'),
  'could_be_better:game': couldBeBetterFor('game'),
  'could_be_better:app': couldBeBetterFor('app'),
  'could_be_better:course': couldBeBetterFor('course'),
  'could_be_better:service': couldBeBetterFor('service'),
  'could_be_better:professional': couldBeBetterFor('professional'),
  'could_be_better:event': couldBeBetterFor('event'),
  'could_be_better:experience': couldBeBetterFor('experience'),
  'could_be_better:others': couldBeBetterFor('others'),
  'could_be_better:food': COULD_BE_BETTER_FOOD,
} as const satisfies Record<string, readonly CuratedTag[]>;

export type CuratedTagSet = keyof typeof CURATED_TAG_VOCABULARIES;

export function getCuratedVocabulary(tagSet: CuratedTagSet): readonly CuratedTag[] {
  return CURATED_TAG_VOCABULARIES[tagSet];
}

/**
 * Tags OFFERED in the composer. Profile-only tags are left out unless their
 * profile is the active one; the full vocabulary above still recognises them.
 */
/** Ordered suggestion subsets only; every saved ID remains in the full vocabulary. */
export const DINING_SUGGESTION_IDS: Partial<Record<CuratedTagSet, readonly string[]>> = {
  'liked:place': ['delicious_food', 'great_ambience', 'good_service', 'generous_portions', 'good_value', 'very_clean'],
  'could_be_better:place': ['slow_service', 'long_wait', 'overpriced', 'bland_food', 'small_portions', 'poor_upkeep'],
  'best_for:place': ['family', 'friends', 'couples', 'celebrations', 'quick_stop', 'solo'],
};

/** Haircare leaves Best For on the general product list (not customised yet). */
export const HAIRCARE_SUGGESTION_IDS: Partial<Record<CuratedTagSet, readonly string[]>> = {
  'liked:product': ['works_as_described', 'gentle_on_scalp', 'pleasant_fragrance', 'good_texture'],
  'could_be_better:product': ['feels_drying', 'causes_buildup', 'overpowering_scent', 'poor_packaging'],
};

/**
 * Skincare reuses four existing product tags and words reactions as the
 * reviewer's own experience; Best For stays on the general product list.
 */
export const SKINCARE_SUGGESTION_IDS: Partial<Record<CuratedTagSet, readonly string[]>> = {
  'liked:product': ['works_as_described', 'gentle_on_skin', 'good_texture'],
  'could_be_better:product': ['noticed_breakouts', 'feels_greasy', 'feels_drying', 'experienced_irritation', 'poor_packaging'],
};

/**
 * Lodging reuses the existing place tags wherever the meaning is the same
 * ("Poorly maintained" covers maintenance problems) and leaves Best For general.
 */
export const LODGING_SUGGESTION_IDS: Partial<Record<CuratedTagSet, readonly string[]>> = {
  'liked:place': ['comfortable_rooms', 'very_clean', 'convenient_location', 'good_service', 'quiet_rooms', 'good_value'],
  'could_be_better:place': ['noisy_rooms', 'dated_facilities', 'poor_upkeep', 'overpriced'],
};

/** Parks & gardens reuse six existing place tags and leave Best For general. */
export const PARKS_SUGGESTION_IDS: Partial<Record<CuratedTagSet, readonly string[]>> = {
  'liked:place': ['peaceful_atmosphere', 'pleasant_greenery', 'very_clean', 'convenient_location', 'good_value'],
  'could_be_better:place': ['too_crowded', 'poor_facilities', 'poor_upkeep', 'overpriced', 'hard_to_find'],
};

/** Per-profile ordered subsets; a tag set a profile does not list keeps its general suggestions. */
export const PROFILE_SUGGESTION_IDS: Readonly<Record<string, Partial<Record<CuratedTagSet, readonly string[]>>>> = {
  dining: DINING_SUGGESTION_IDS,
  haircare: HAIRCARE_SUGGESTION_IDS,
  lodging: LODGING_SUGGESTION_IDS,
  outdoors: PARKS_SUGGESTION_IDS,
  skincare: SKINCARE_SUGGESTION_IDS,
};

export function getSuggestedVocabulary(tagSet: CuratedTagSet, activeProfile: string | null = null): readonly CuratedTag[] {
  const subsets = activeProfile && Object.prototype.hasOwnProperty.call(PROFILE_SUGGESTION_IDS, activeProfile)
    ? PROFILE_SUGGESTION_IDS[activeProfile]
    : null;
  const ids = subsets?.[tagSet];
  if (ids) return ids.map((id) => {
    const tag = findCuratedTag(tagSet, id);
    if (!tag) throw new Error(`Missing ${activeProfile} suggestion: ${tagSet}/${id}`);
    return tag;
  });
  return CURATED_TAG_VOCABULARIES[tagSet].filter((t) => !t.profile || t.profile === activeProfile);
}

/** Label lookup for rendering stored codes. Unknown codes are NOT invented here. */
export function findCuratedTag(tagSet: CuratedTagSet, value: string): CuratedTag | undefined {
  return CURATED_TAG_VOCABULARIES[tagSet].find((t) => t.value === value);
}

/** Per-purpose caps, keyed by the tag set's field prefix. */
export function getCuratedTagLimits(tagSet: CuratedTagSet): CuratedTagLimits {
  return tagSet.startsWith('best_for:') ? CURATED_TAG_LIMITS : STOOD_OUT_TAG_LIMITS;
}
