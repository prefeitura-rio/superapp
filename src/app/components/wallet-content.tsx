'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
// DELETAR: mock de dados para visualização do redesign
import {
  MOCK_INVITATIONS,
  MOCK_VEHICLES,
} from '@/app/components/cadmicro/__DELETAR__mock-data'
import { PendingInviteAccordion } from '@/app/components/cadmicro/pending-invite-accordion'
import { PetCard } from '@/app/components/wallet-cards/pet-wallet'
import {
  VehicleCard,
  VehicleCardsLoadingSkeleton,
} from '@/app/components/wallet-cards/vehicle-card'
import { WalletCardsWrapper } from '@/app/components/wallet-cards-wrapper'
import { WalletTabs } from '@/app/components/wallet-tabs'
import petsEmptyImage from '@/assets/dog-pet.svg'
import { PlusIcon } from '@/assets/icons'
import { useCadmicroInvitations } from '@/hooks/cadmicro/use-cadmicro-invitations'
import { useCadmicroQueryErrorToast } from '@/hooks/cadmicro/use-cadmicro-query-error-toast'
import { useCadmicroVehicles } from '@/hooks/cadmicro/use-cadmicro-vehicles'
import type {
  ModelsCitizenWallet,
  ModelsMaintenanceRequest,
  ModelsPet,
} from '@/http/models'
import { isFeatureEnabled } from '@/lib/feature-flags'
import type { HealthUnitInfo, HealthUnitRisk } from '@/lib/health-unit'

interface WalletContentProps {
  pets: ModelsPet[]
  walletData?: ModelsCitizenWallet
  maintenanceRequests?: ModelsMaintenanceRequest[]
  healthUnitData?: HealthUnitInfo
  healthUnitRiskData?: HealthUnitRisk
  isSalesforceEnabled: boolean
}

export function WalletContent({
  pets,
  walletData,
  maintenanceRequests,
  healthUnitData,
  healthUnitRiskData,
  isSalesforceEnabled,
}: WalletContentProps) {
  const searchParams = useSearchParams()
  const cadmicroEnabled = isFeatureEnabled('cadmicro')
  const isCadmicroView =
    cadmicroEnabled && searchParams.get('mobilidade') === 'true'
  const isPetsView = !isCadmicroView && searchParams.get('pets') === 'true'
  const activeTab = isCadmicroView ? 'cadmicro' : isPetsView ? 'pets' : 'cards'

  const sisbichoHref = isSalesforceEnabled
    ? '/servicos/categoria/animais/cadastro-de-animais-no-sisbicho'
    : '/servicos/categoria/animais/cadastro-de-animais-no-sisbicho-b5ad2d27'

  const {
    data: vehiclesReal = [],
    isLoading: isLoadingVehicles,
    isError: isVehiclesError,
  } = useCadmicroVehicles({ enabled: isCadmicroView })
  const { data: invitationsReal = [], isError: isInvitationsError } =
    useCadmicroInvitations({
      enabled: isCadmicroView,
    })

  // DELETAR: sobrescreve dados reais com mock para visualização do redesign
  const vehicles = vehiclesReal.length > 0 ? vehiclesReal : MOCK_VEHICLES
  const invitations =
    invitationsReal.length > 0 ? invitationsReal : MOCK_INVITATIONS

  useCadmicroQueryErrorToast(
    isVehiclesError,
    'Não foi possível carregar os veículos',
    'cadmicro-vehicles-error'
  )
  useCadmicroQueryErrorToast(
    isInvitationsError,
    'Não foi possível carregar os convites',
    'cadmicro-invitations-error'
  )

  return (
    <div className="pt-2">
      <WalletTabs activeTab={activeTab} />

      <div className="mt-8">
        {isCadmicroView ? (
          <div className="pb-10 w-full">
            <PendingInviteAccordion
              className="mb-6"
              invitations={invitations}
            />

            {/* Header: título + subtítulo */}
            <div className="mb-4">
              <h1 className="text-2xl font-semibold leading-8 tracking-normal text-foreground">
                CadMicro
              </h1>
              <p className="text-sm font-normal leading-5 tracking-normal text-muted-foreground">
                Cadastro de Microequipamentos Eletrificados
              </p>
            </div>

            {/* Card container */}
            <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4">
              {/* Card header: label + count + botão */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium leading-5 tracking-normal text-foreground">
                    Meus equipamentos
                  </span>
                  <span className="text-sm font-normal leading-4 tracking-normal text-muted-foreground">
                    {isLoadingVehicles
                      ? '...'
                      : `${vehicles.length} ${vehicles.length === 1 ? 'equipamento' : 'equipamentos'}`}
                  </span>
                </div>

                <Link
                  href="/carteira/cadmicro/adicionar-veiculo"
                  className="flex h-11 shrink-0 items-center gap-2 rounded-full border border-[#C4C4CA] bg-secondary px-5 text-sm font-medium leading-5 text-foreground transition-colors hover:bg-secondary/80"
                >
                  <PlusIcon className="size-4 shrink-0" />
                  Adicionar
                </Link>
              </div>

              {/* Conteúdo: loading / lista / empty */}
              {isLoadingVehicles ? (
                <VehicleCardsLoadingSkeleton />
              ) : vehicles.length > 0 ? (
                <div className="flex flex-wrap gap-6">
                  {vehicles.map(vehicle => (
                    <VehicleCard
                      key={vehicle.id}
                      vehicle={vehicle}
                      href={`/carteira/cadmicro/${vehicle.id}`}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-center rounded-2xl border border-dashed border-[#C4C4CA] py-10">
                  <span className="text-center text-sm font-normal leading-5 tracking-normal text-muted-foreground">
                    Nenhum equipamento cadastrado
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : isPetsView ? (
          <div className="pb-10 w-full">
            {pets.length > 0 ? (
              <div className="grid w-full grid-cols-1 gap-2 min-[896px]:grid-cols-2">
                {pets.map(pet => (
                  <PetCard
                    key={pet.id_animal}
                    petData={pet}
                    enableFlip={false}
                    asLink
                    showInitialShine
                    href={`/carteira/pet/${pet.id_animal}`}
                    className="w-full"
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center pt-6">
                <Image
                  src={petsEmptyImage}
                  alt="Nenhum pet cadastrado"
                  width={112}
                  height={200}
                  className="object-contain"
                  priority
                />

                <div className="mt-4 px-4 text-left w-full">
                  <h2 className="text-3xl font-medium text-foreground leading-9">
                    Você ainda não tem um animal cadastrado
                  </h2>
                  <p className="mt-2 text-sm font-normal text-muted-foreground leading-5">
                    Conheça o{' '}
                    <Link
                      href={sisbichoHref}
                      target="_blank"
                      className="text-primary"
                    >
                      Sisbicho
                    </Link>
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <WalletCardsWrapper
            walletData={walletData}
            maintenanceRequests={maintenanceRequests}
            healthUnitData={healthUnitData}
            healthUnitRiskData={healthUnitRiskData}
            isSalesforceEnabled={isSalesforceEnabled}
          />
        )}
      </div>
    </div>
  )
}
