import type { CadmicroCitizen } from '@/lib/cadmicro/eligibility'
import { getDalCitizenCpf } from '@/lib/dal'

export async function loadCadmicroCitizen(
  cpf: string
): Promise<CadmicroCitizen | null> {
  try {
    const response = await getDalCitizenCpf(cpf)
    if (response.status === 200 && response.data) {
      return response.data
    }
    return null
  } catch {
    return null
  }
}
