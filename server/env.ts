export function getEnv(name: string): string | undefined {
  const value = process.env[name]
  return value && value.trim().length ? value.trim() : undefined
}

export function getPublicBaseUrl() {
  return getEnv('TICKETGATE_PUBLIC_BASE_URL') ?? getEnv('PUBLIC_BASE_URL') ?? 'http://localhost:3000'
}
