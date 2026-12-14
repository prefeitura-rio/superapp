import { SecondaryHeader } from '@/app/components/secondary-header'
import { Skeleton } from '@/components/ui/skeleton'

export default function ConfirmarImovelLoading() {
  return (
    <div className="mx-auto flex min-h-lvh max-w-4xl flex-col pt-20 pb-4 text-foreground">
      <SecondaryHeader
        title=""
        className="max-w-4xl"
        route="/divida-ativa/imoveis/novo"
      />

      <div className="flex flex-col px-4 pt-2">
        <div className="pb-6">
          <Skeleton className="mb-2 h-8 w-full" />
          <Skeleton className="h-8 w-44" />
        </div>
        <Skeleton className="h-44 w-full rounded-2xl" />
        <div className="mt-8 flex gap-3">
          <Skeleton className="h-13 flex-1 rounded-full" />
          <Skeleton className="h-13 flex-1 rounded-full" />
        </div>
      </div>
    </div>
  )
}
