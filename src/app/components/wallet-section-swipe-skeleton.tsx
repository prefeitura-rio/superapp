import { Skeleton } from '@/components/ui/skeleton'

/** Em arquivo próprio: o `WalletSectionClient` o usa enquanto a carteira
 * carrega, sem levar junto os cartões (carregados sob demanda). */
export function CarteiraSectionSwipeSkeleton() {
  return (
    <section className="mt-4 w-full overflow-x-auto sm:mt-0">
      {/* Mobile */}
      <div className="sm:hidden">
        <div className="flex items-center px-4 justify-between mb-4">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-5 w-20" />
        </div>
        <div className="relative w-full overflow-x-auto pb-2 no-scrollbar">
          <div className="flex px-4 gap-2 w-max">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={`wallet-card-mobile-${i}`} className="min-w-[300px]">
                <Skeleton className="w-[310px] h-[188px] rounded-3xl" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop */}
      <div className="hidden sm:block">
        <div className="flex items-center px-4 justify-between mb-4">
          <Skeleton className="h-5 w-16 rounded-3xl" />
          <Skeleton className="h-5 w-20 rounded-3xl" />
        </div>
        <div className="px-4 pb-2">
          <div className="grid grid-cols-2 gap-2 mb-0">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={`wallet-card-desktop-${i}`} className="w-full">
                <Skeleton className="w-full h-[188px] rounded-3xl" />
              </div>
            ))}
          </div>
          <div className="justify-center items-center h-12 flex">
            <div className="flex items-center gap-1.5">
              <Skeleton className="w-2 h-1.5 rounded-full" />
              <Skeleton className="w-2 h-1.5 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
