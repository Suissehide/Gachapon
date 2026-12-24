import { PrismaPg } from '@prisma/adapter-pg'
import Redis from 'ioredis'

import { PrismaClient } from '../generated/client'
import { maintenanceUrl, templateDatabaseName } from './helpers/e2e-database'

/**
 * Une base neuve et un index Redis vide pour CHAQUE fichier e2e.
 *
 * Jest attend cette fonction avant de charger le fichier. Copier le modele
 * migre par `globalSetup` coute ~0,1 s ; en echange, un fichier ne voit jamais
 * ce qu'un autre a laisse, et l'ordre d'execution ne change plus le resultat.
 */
module.exports = async () => {
  const runUrl = process.env.DATABASE_URL as string
  const runName = new URL(runUrl).pathname.replace(/^\//, '')

  const admin = new PrismaClient({
    adapter: new PrismaPg({ connectionString: maintenanceUrl(runUrl) }),
  })
  try {
    // WITH (FORCE) : un fichier precedent a pu laisser une connexion ouverte.
    await admin.$executeRawUnsafe(
      `DROP DATABASE IF EXISTS "${runName}" WITH (FORCE)`,
    )
    await admin.$executeRawUnsafe(
      `CREATE DATABASE "${runName}" TEMPLATE "${templateDatabaseName(runName)}"`,
    )
  } finally {
    await admin.$disconnect()
  }

  const redis = new Redis(process.env.REDIS_URL as string)
  try {
    await redis.flushdb()
  } finally {
    redis.disconnect()
  }
}
