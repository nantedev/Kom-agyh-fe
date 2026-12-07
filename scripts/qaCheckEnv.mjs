import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import console from 'node:console'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1'])

function validateDeployedUrl(name, rawValue, errors) {
  const value = rawValue?.trim() ?? ''
  if (!value) {
    errors.push(`${name} est manquant dans .env.qa.`)
    return ''
  }

  if (/<\s*pr[eé]nom\s*>/i.test(value)) {
    errors.push(`${name} contient encore un placeholder (<prénom>).`)
    return value
  }

  let parsed
  try {
    parsed = new URL(value)
  } catch {
    errors.push(`${name} n'est pas une URL valide : ${value}`)
    return value
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    errors.push(`${name} doit utiliser http:// ou https://.`)
  }

  if (LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
    errors.push(`${name} pointe sur ${parsed.hostname} : le QA doit viser l'URL déployée, jamais localhost (RM2).`)
  }

  return value
}

const errors = []
const envQaExists = fs.existsSync(path.join(process.cwd(), '.env.qa'))

if (!envQaExists) {
  errors.push('Fichier .env.qa introuvable. Crée-le depuis .env.qa.example avant de lancer /run-qa.')
}

const qaBaseUrl = validateDeployedUrl('QA_BASE_URL', process.env.QA_BASE_URL, errors)
const apiUrl = validateDeployedUrl('VITE_API_URL', process.env.VITE_API_URL, errors)
const hasDatabaseUrl = Boolean(process.env.E2E_DATABASE_URL?.trim())

const ok = envQaExists && errors.length === 0

console.log(
  JSON.stringify(
    {
      ok,
      qaBaseUrl: qaBaseUrl || null,
      apiUrl: apiUrl || null,
      hasDatabaseUrl,
      errors,
    },
    null,
    2,
  ),
)

process.exit(ok ? 0 : 1)
