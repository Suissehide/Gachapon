type UnlockEffectType = 'UNLOCK_ORDERS' | 'UNLOCK_ALCHEMY' | 'UNLOCK_WANDERER'

/**
 * Pose sur le joueur le nœud de déblocage demandé (créé à la volée s'il
 * n'existe pas encore, avec sa branche) : l'e2e n'a pas le seed de l'arbre.
 */
export async function grantUnlockNode(
  prisma: any,
  userId: string,
  effectType: UnlockEffectType,
) {
  let node = await prisma.skillNode.findFirst({ where: { effectType } })
  if (!node) {
    const branchName = 'Test déblocages'
    const branch =
      (await prisma.skillBranch.findFirst({ where: { nameFr: branchName } })) ??
      (await prisma.skillBranch.create({
        data: {
          nameFr: branchName,
          nameEn: 'Test unlocks',
          descriptionFr: 'Test',
          descriptionEn: 'Test',
          icon: 'lock',
          color: '#888888',
          order: 99,
        },
      }))
    node = await prisma.skillNode.create({
      data: {
        branchId: branch.id,
        nameFr: `Test ${effectType}`,
        nameEn: `Test ${effectType}`,
        descriptionFr: 'Test',
        descriptionEn: 'Test',
        icon: 'lock',
        maxLevel: 1,
        effectType,
        posX: 0,
        posY: 0,
        levels: { create: [{ level: 1, effect: 1 }] },
      },
    })
  }
  await prisma.userSkill.upsert({
    where: { userId_nodeId: { userId, nodeId: node.id } },
    create: { userId, nodeId: node.id, level: 1 },
    update: { level: 1 },
  })
}
