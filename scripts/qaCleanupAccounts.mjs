import process from 'node:process'
import console from 'node:console'
import pg from 'pg'

function parseArgs(argv) {
  let confirm = false
  let since = null
  let pattern = '%@test.dev'

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--confirm') {
      confirm = true
    } else if (arg === '--since' && argv[i + 1]) {
      since = argv[i + 1]
      i += 1
    } else if (arg === '--pattern' && argv[i + 1]) {
      pattern = argv[i + 1]
      i += 1
    }
  }

  return { confirm, since, pattern }
}

const { confirm, since, pattern } = parseArgs(process.argv.slice(2))
const databaseUrl = process.env.E2E_DATABASE_URL?.trim()

if (!databaseUrl) {
  console.log(
    JSON.stringify(
      {
        ok: false,
        error: 'E2E_DATABASE_URL est manquant dans .env.qa.',
      },
      null,
      2,
    ),
  )
  process.exit(1)
}

if (since && Number.isNaN(Date.parse(since))) {
  console.log(
    JSON.stringify(
      {
        ok: false,
        error: `Date --since invalide : ${since}`,
      },
      null,
      2,
    ),
  )
  process.exit(1)
}

const params = [pattern]
let whereClause = 'email LIKE $1'
if (since) {
  params.push(since)
  whereClause += ' AND "createdAt" >= $2'
}

const client = new pg.Client({ connectionString: databaseUrl })

try {
  await client.connect()

  if (confirm) {
    const result = await client.query(
      `DELETE FROM "user" WHERE ${whereClause} RETURNING email`,
      params,
    )
    console.log(
      JSON.stringify(
        {
          ok: true,
          mode: 'deleted',
          count: result.rowCount ?? 0,
          emails: result.rows.map((row) => row.email),
        },
        null,
        2,
      ),
    )
  } else {
    const result = await client.query(
      `SELECT id, email, "createdAt" FROM "user" WHERE ${whereClause} ORDER BY "createdAt" DESC`,
      params,
    )
    console.log(
      JSON.stringify(
        {
          ok: true,
          mode: 'dry-run',
          count: result.rowCount ?? 0,
          accounts: result.rows,
        },
        null,
        2,
      ),
    )
  }
} catch (error) {
  console.log(
    JSON.stringify(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      null,
      2,
    ),
  )
  process.exitCode = 1
} finally {
  await client.end()
}
