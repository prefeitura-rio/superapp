import { SecondaryHeader } from '@/app/components/secondary-header'
import { Skeleton } from '@/components/ui/skeleton'

export default function NomeImovelLoading() {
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
          <Skeleton className="h-8 w-56" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="mt-4 h-13 w-full rounded-full" />
        </div>
      </div>
    </div>
  )
}
