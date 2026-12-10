import { NextResponse } from 'next/server'
import { getCitizenCpfPets } from '@/http/citizen/citizen'
import type { ModelsPet } from '@/http/models'
import {
  getDalCitizenCpfMaintenanceRequest,
  getDalCitizenCpfWallet,
  getDalHealthUnitInfo,
  getDalHealthUnitRisk,
} from '@/lib/dal'
import { getUserInfoFromToken } from '@/lib/user-info'

const NO_CACHE_HEADERS = {
  'Cache-Control': 'private, no-cache, no-store, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
}

export async function GET() {
  try {
    const userAuthInfo = await getUserInfoFromToken()
    const isLoggedIn = !!(userAuthInfo.cpf && userAuthInfo.name)

    if (!isLoggedIn) {
      return NextResponse.json(
        {
          walletData: null,
          maintenanceRequests: null,
          healthUnitData: null,
          healthUnitRiskData: null,
          pets: [],
        },
        { headers: NO_CACHE_HEADERS }
      )
    }

    let healthUnitData
    let healthUnitRiskData

    // Carteira, chamados e pets são leituras independentes do RMI: em paralelo, com
    // o RMI sem responder, a rota espera um tempo limite e não a soma dos três.
    const [walletData, maintenanceRequests, pets] = await Promise.all([
      // Fetch wallet data
      (async () => {
        try {
          const walletResponse = await getDalCitizenCpfWallet(userAuthInfo.cpf)
          if (walletResponse.status === 200) {
            return walletResponse.data
          }
          console.error(
            'Failed to fetch wallet data status:',
            walletResponse.data
          )
        } catch (error) {
          console.error('Error fetching wallet data:', error)
        }
        return undefined
      })(),
      // Fetch maintenance requests data
      (async () => {
        try {
          const maintenanceResponse = await getDalCitizenCpfMaintenanceRequest(
            userAuthInfo.cpf,
            {
              page: 1,
              per_page: 100, // Get all requests for counting
            }
          )
          if (maintenanceResponse.status === 200) {
            return maintenanceResponse.data.data
          }
          console.error(
            'Failed to fetch maintenance requests status:',
            maintenanceResponse.data
          )
        } catch (error) {
          console.error('Error fetching maintenance requests:', error)
        }
        return undefined
      })(),
      // Fetch pets associated with the logged-in CPF
      (async (): Promise<ModelsPet[]> => {
        try {
          const petsResponse = await getCitizenCpfPets(userAuthInfo.cpf)

          if (
            petsResponse.status === 200 &&
            petsResponse.data?.data &&
            Array.isArray(petsResponse.data.data)
          ) {
            return petsResponse.data.data
          }
        } catch (error) {
          console.error('Error fetching pets:', error)
        }
        return []
      })(),
    ])

    // Fetch health unit info and risk if CNES is available (depends on the wallet)
    const cnes = walletData?.saude?.clinica_familia?.id_cnes
    if (cnes) {
      try {
        const [unitResponse, riskResponse] = await Promise.all([
          getDalHealthUnitInfo(cnes),
          getDalHealthUnitRisk(cnes),
        ])
        if (unitResponse.status === 200) {
          healthUnitData = unitResponse.data
        } else {
          console.error('Failed to fetch health unit data:', unitResponse.data)
        }
        if (riskResponse.status === 200) {
          healthUnitRiskData = riskResponse.data
        } else {
          console.error(
            'Failed to fetch health unit risk data:',
            riskResponse.data
          )
        }
      } catch (error) {
        console.error('Error fetching health unit data:', error)
      }
    }

    return NextResponse.json(
      {
        walletData,
        maintenanceRequests,
        healthUnitData,
        healthUnitRiskData,
        pets,
      },
      { headers: NO_CACHE_HEADERS }
    )
  } catch (error) {
    console.error('Error in wallet API route:', error)
    return NextResponse.json(
      {
        walletData: null,
        maintenanceRequests: null,
        healthUnitData: null,
        healthUnitRiskData: null,
        pets: [],
        error: 'Failed to fetch wallet data',
      },
      { status: 500, headers: NO_CACHE_HEADERS }
    )
  }
}
