import type { IocContainer } from '../../../types/application/ioc'
import type {
  TeamSummary,
  TeamWithMembers,
} from '../../../types/domain/team/team.types'
import type { PrimaTransactionClient } from '../../../types/infra/orm/client'
import type { ITeamRepository } from '../../../types/infra/orm/repositories/team.repository.interface'
import type { PostgresPrismaClient } from '../postgres-client'

export class TeamRepository implements ITeamRepository {
  readonly #prisma: PostgresPrismaClient

  constructor({ postgresOrm }: IocContainer) {
    this.#prisma = postgresOrm.prisma
  }

  findById(id: string): Promise<TeamWithMembers | null> {
    return this.#prisma.team.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true,
                prestigeRank: true,
              },
            },
          },
        },
      },
    }) as unknown as Promise<TeamWithMembers | null>
  }

  findByUserId(userId: string): Promise<TeamSummary[]> {
    return this.#prisma.team.findMany({
      where: { members: { some: { userId } } },
      include: {
        _count: { select: { members: true } },
        // La ligne d'appartenance DU LECTEUR, et elle seule : la liste
        // affiche son propre rôle à côté du nombre de membres, et charger
        // les 35 membres de chaque équipe pour en lire un seul serait
        // absurde. Le `where` de la requête garantit qu'elle existe.
        members: {
          where: { userId },
          select: { role: true, joinedAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }) as unknown as Promise<TeamSummary[]>
  }

  countByUserId(userId: string): Promise<number> {
    return this.#prisma.teamMember.count({ where: { userId } })
  }

  create(
    ownerId: string,
    data: { name: string; slug: string; description?: string },
  ): Promise<TeamWithMembers> {
    return this.#prisma.team.create({
      data: {
        ...data,
        ownerId,
        members: {
          create: { userId: ownerId, role: 'OWNER' },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true,
                prestigeRank: true,
              },
            },
          },
        },
      },
    }) as unknown as Promise<TeamWithMembers>
  }

  update(
    id: string,
    data: {
      name: string
      slug: string
      description?: string
      motto?: string | null
      hue?: number | null
      recruiting?: boolean
    },
  ): Promise<TeamWithMembers> {
    return this.#prisma.team.update({
      where: { id },
      data,
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true,
                prestigeRank: true,
              },
            },
          },
        },
      },
    }) as unknown as Promise<TeamWithMembers>
  }

  deleteInTx(tx: PrimaTransactionClient, id: string): Promise<void> {
    return tx.team.delete({ where: { id } }).then(() => undefined)
  }
}
