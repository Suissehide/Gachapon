import { apiUrl } from '../constants/config.constant.ts'
import i18n from '../i18n/index.ts'
import { handleHttpError } from '../libs/httpErrorHandler.ts'
import { fetchWithAuth } from './fetchWithAuth.ts'

export type SkillNodeLevel = {
  nodeId: string
  level: number
  effect: number
  cost: number
  malus: number | null
}
export type SkillEdge = {
  fromNodeId: string
  toNodeId: string
  minLevel: number
  sourceHandle?: string
  targetHandle?: string
}
export type SkillNode = {
  id: string
  branchId: string
  name: string
  nameFr: string
  nameEn: string
  description: string
  descriptionFr: string
  descriptionEn: string
  icon: string
  maxLevel: number
  effectType: string
  posX: number
  posY: number
  levels: SkillNodeLevel[]
  edgesFrom: SkillEdge[]
  edgesTo: SkillEdge[]
}
export type SkillBranch = {
  id: string
  name: string
  nameFr: string
  nameEn: string
  description: string
  descriptionFr: string
  descriptionEn: string
  icon: string
  color: string
  order: number
  nodes: SkillNode[]
}

// `name`/`description` sont des champs calculés côté back (voir
// localized.extension.ts) : jamais soumis en écriture, seules les paires
// Fr/En le sont.
export type CreateSkillBranchInput = Omit<
  SkillBranch,
  'id' | 'nodes' | 'name' | 'description'
>
export type UpdateSkillBranchInput = Partial<CreateSkillBranchInput>
export type CreateSkillNodeInput = Omit<
  SkillNode,
  'id' | 'edgesFrom' | 'edgesTo' | 'name' | 'description'
>
export type UpdateSkillNodeInput = Partial<CreateSkillNodeInput>
export type SkillEffects = {
  upgradeDustDiscount: number
  goldShopDiscount: number
  equipUpgradeDiscount: number
  salvageBonus: number
  dustHarvestMultiplier: number
  [key: string]: number
}
export type SkillTreeState = {
  branches: SkillBranch[]
  userSkills: { userId: string; nodeId: string; level: number }[]
  skillPoints: number
  totalInvested: number
  resetCost: number
  effects: SkillEffects
}
export type SkillConfig = { id: number; resetCostPerPoint: number }

export const SkillsApi = {
  getState: async (): Promise<SkillTreeState> => {
    const res = await fetchWithAuth(`${apiUrl}/skills`)
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('skills:apiTitles.operations.loadTree'))
    }
    return res.json()
  },

  invest: async (
    nodeId: string,
  ): Promise<{ nodeId: string; newLevel: number; skillPoints: number }> => {
    const res = await fetchWithAuth(`${apiUrl}/skills/${nodeId}/invest`, {
      method: 'POST',
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('skills:toasts.investErrorTitle'))
    }
    return res.json()
  },

  investBatch: async (
    allocations: { nodeId: string; levels: number }[],
  ): Promise<{ skillPoints: number }> => {
    const res = await fetchWithAuth(`${apiUrl}/skills/invest-batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allocations }),
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('skills:apiTitles.operations.saveSkills'))
    }
    return res.json()
  },

  ackResetNotice: async (): Promise<void> => {
    const res = await fetchWithAuth(`${apiUrl}/skills/reset-notice/ack`, {
      method: 'POST',
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('skills:apiTitles.operations.loadTree'))
    }
  },

  reset: async (): Promise<{ skillPoints: number; dustSpent: number }> => {
    const res = await fetchWithAuth(`${apiUrl}/skills/reset`, {
      method: 'POST',
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('skills:apiTitles.operations.reset'))
    }
    return res.json()
  },

  // Admin
  adminGetTree: async (): Promise<SkillBranch[]> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/skills/tree`)
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminLoadTree'),
      )
    }
    return res.json()
  },

  adminGetConfig: async (): Promise<SkillConfig> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/skills/config`)
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminLoadConfig'),
      )
    }
    return res.json()
  },

  adminUpdateConfig: async (
    data: Partial<SkillConfig>,
  ): Promise<SkillConfig> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/skills/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminUpdateConfig'),
      )
    }
    return res.json()
  },

  adminCreateBranch: async (
    data: CreateSkillBranchInput,
  ): Promise<SkillBranch> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/skills/branches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminCreateBranch'),
      )
    }
    return res.json()
  },

  adminUpdateBranch: async (
    id: string,
    data: UpdateSkillBranchInput,
  ): Promise<SkillBranch> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/skills/branches/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminUpdateBranch'),
      )
    }
    return res.json()
  },

  adminDeleteBranch: async (id: string): Promise<void> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/skills/branches/${id}`, {
      method: 'DELETE',
    })
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminDeleteBranch'),
      )
    }
  },

  adminCreateNode: async (data: CreateSkillNodeInput): Promise<SkillNode> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/skills/nodes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminCreateNode'),
      )
    }
    return res.json()
  },

  adminUpdateNode: async (
    id: string,
    data: UpdateSkillNodeInput,
  ): Promise<SkillNode> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/skills/nodes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminUpdateNode'),
      )
    }
    return res.json()
  },

  adminDeleteNode: async (id: string): Promise<void> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/skills/nodes/${id}`, {
      method: 'DELETE',
    })
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminDeleteNode'),
      )
    }
  },

  adminCreateEdge: async (data: SkillEdge): Promise<SkillEdge> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/skills/edges`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminCreateLink'),
      )
    }
    return res.json()
  },

  adminDeleteEdge: async (
    fromNodeId: string,
    toNodeId: string,
  ): Promise<void> => {
    const res = await fetchWithAuth(
      `${apiUrl}/admin/skills/edges/${fromNodeId}/${toNodeId}`,
      {
        method: 'DELETE',
      },
    )
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('skills:apiTitles.operations.adminDeleteLink'),
      )
    }
  },
}
