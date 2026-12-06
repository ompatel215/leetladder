// Error tracking (Sentry) and product analytics (PostHog). Both are off unless their key is set
// (Vercel env vars), and both load lazily so they cost nothing in the main bundle.
const env = import.meta.env
const environment = env.VITE_VERCEL_ENV ?? env.MODE // production / preview / development

let posthog: typeof import('posthog-js').default | undefined

export function initObservability() {
  if (env.VITE_SENTRY_DSN)
    import('@sentry/react').then(Sentry => Sentry.init({ dsn: env.VITE_SENTRY_DSN, environment }))
  if (env.VITE_POSTHOG_KEY)
    import('posthog-js').then(({ default: ph }) => {
      ph.init(env.VITE_POSTHOG_KEY, {
        api_host: env.VITE_POSTHOG_HOST ?? 'https://us.i.posthog.com',
        person_profiles: 'identified_only', // anonymous: no accounts yet
        autocapture: false, // only the events below; the editor would otherwise flood it
      })
      ph.register({ environment })
      posthog = ph
    })
}

type Events = {
  onboarding_completed: { experience: string; path: string; new_per_day: number; prior_count: number }
  problem_solved: { id: string; pattern: string; difficulty: string; grade: number; hints: number; review: boolean }
}

export function track<E extends keyof Events>(event: E, props: Events[E]) {
  posthog?.capture(event, props)
}
