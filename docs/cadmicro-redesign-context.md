# CadMicro — Mapeamento Completo do Fluxo Atual

> **Data:** 13 de dezembro de 2025  
> **Propósito:** Referência para o redesign de frontend. Mapeia tudo que existe hoje — rotas, componentes, endpoints, schemas, tipos, fluxos e lacunas — para que o redesign visual não tenha surpresas técnicas.

---

## 1. O que é o CadMicro

Carteira digital de veículos de mobilidade elétrica da Prefeitura do Rio (`pref.rio`). Tipos de veículo suportados: **bicicleta elétrica**, **autopropelido** e **ciclomotor** (tipo `VehicleType = 'bicicleta_eletrica' | 'autopropelido' | 'ciclomotor'`).

Dois papéis possíveis para o cidadão em relação a um veículo:
- **Proprietário** (`proprietaria`) — cria, edita, deleta o veículo e convida/remove condutores
- **Condutor** (`condutor`) — aceita/rejeita convite, pode sair do veículo; não pode editar

Feature flag: `cadmicro` em `NEXT_PUBLIC_FEATURE_FLAG`. Sem ela, o middleware reescreve `/carteira/cadmicro/*` para `/not-found`.

---

## 2. Arquitetura em camadas

```
RMI API (app-rmi — swagger em GitHub prefeitura-rio/app-rmi)
  ↓  gerado por Orval
src/http/mobilidade/mobilidade.ts          ← cliente gerado, não editar
src/http/models/models*.ts                 ← tipos gerados, não editar
  ↓  services com mappers
src/lib/cadmicro/vehicle-service.ts
src/lib/cadmicro/invitation-service.ts
src/lib/cadmicro/catalog-service.ts
src/lib/cadmicro/mappers.ts                ← RMI → UI
  ↓  BFF (Route Handlers — Next.js)
src/app/api/cadmicro/*/route.ts
  ↓  React Query (leitura) + Server Actions (escrita)
src/hooks/cadmicro/*
src/actions/cadmicro/*
  ↓  UI
src/app/(app)/(logged-in)/carteira/cadmicro/*
src/app/components/cadmicro/*              ← componentes compartilhados da carteira
```

---

## 3. Rotas e páginas

| Rota | Componente principal | Natureza | Arquivo |
|------|----------------------|----------|---------|
| `/carteira/cadmicro` | — | Redirect → `/carteira?mobilidade=true` | `cadmicro/page.tsx` |
| `/carteira/cadmicro/adicionar-veiculo` | `VehicleRegistrationFlow` | Server page + Client container | `adicionar-veiculo/page.tsx` |
| `/carteira/cadmicro/[vehicleId]` | `VehicleDetailPage` | Server page + Client | `[vehicleId]/page.tsx` |
| `/carteira/cadmicro/[vehicleId]/editar` | `VehicleEditForm` | Server page + Client form | `[vehicleId]/editar/page.tsx` |
| `/carteira/cadmicro/[vehicleId]/adicionar-condutor` | `ConductorInviteFlow` | Server page + Client form | `[vehicleId]/adicionar-condutor/page.tsx` |

A aba **Veículos** na carteira (`/carteira`) é renderizada por `src/app/components/wallet-content.tsx` quando a flag `cadmicro` está ativa.

---

## 4. Endpoints RMI

Todos gerados por Orval em `src/http/mobilidade/mobilidade.ts`. Base URL: `process.env.BASE_API_URL_RMI`. Auth: JWT cookie → Bearer (via BFF).

### Veículos

| Método | Path RMI | Função Orval | Descrição |
|--------|----------|--------------|-----------|
| `GET` | `/citizen/{cpf}/vehicles` | `getCitizenCpfVehicles` | Lista da carteira (paginado: `page`, `per_page`) |
| `GET` | `/citizen/{cpf}/vehicles/{vehicleId}` | `getCitizenCpfVehiclesVehicleId` | Detalhe. `owner_name/phone/email` enriquecidos via RMI pelo backend |
| `POST` | `/citizen/{cpf}/vehicles` | `postCitizenCpfVehicles` | Criar veículo. `registration_number` gerado pelo backend (formato `RJ-E-XXXXXX`) |
| `PATCH` | `/citizen/{cpf}/vehicles/{vehicleId}` | `patchCitizenCpfVehiclesVehicleId` | Editar veículo |
| `DELETE` | `/citizen/{cpf}/vehicles/{vehicleId}` | `deleteCitizenCpfVehiclesVehicleId` | Soft-delete (apenas proprietário) |

### Condutores e Convites

| Método | Path RMI | Função Orval | Descrição |
|--------|----------|--------------|-----------|
| `GET` | `/citizen/{cpf}/vehicles/{vehicleId}/conductors` | `getCitizenCpfVehiclesVehicleIdConductors` | Lista `pending` + `accepted`. Aceitos enriquecidos com contato ao vivo via RMI |
| `POST` | `/citizen/{cpf}/vehicles/{vehicleId}/conductors` | `postCitizenCpfVehiclesVehicleIdConductors` | Convidar condutor |
| `DELETE` | `/citizen/{cpf}/vehicles/{vehicleId}/conductors/{conductorId}` | `deleteCitizenCpfVehiclesVehicleIdConductorsConductorId` | Remover condutor (proprietário) ou sair do veículo (condutor) |
| `GET` | `/citizen/{cpf}/vehicle-invitations` | `getCitizenCpfVehicleInvitations` | Convites pendentes para o CPF autenticado |
| `PATCH` | `/citizen/{cpf}/vehicle-invitations/{conductorId}` | `patchCitizenCpfVehicleInvitationsConductorId` | Aceitar ou rejeitar convite |

### Catálogo

| Método | Path RMI | Função Orval | Descrição |
|--------|----------|--------------|-----------|
| `GET` | `/mobilidade/vehicle-brands` | `getMobilidadeVehicleBrands` | Lista de marcas (inclui sentinel "Outro") |
| `GET` | `/mobilidade/vehicle-models?brand_id={id}` | `getMobilidadeVehicleModels` | Modelos por marca (inclui sentinel "Outro") |
| `GET` | `/mobilidade/vehicle-colors` | `getMobilidadeVehicleColors` | Lista de cores permitidas |

---

## 5. BFF (Route Handlers internos do Next.js)

Localizados em `src/app/api/cadmicro/`. Todos autenticados via JWT cookie.

| Rota interna | Chama | Retorna |
|---|---|---|
| `GET /api/cadmicro/vehicles` | `listCadmicroVehicles()` | `{ vehicles: WalletVehicle[] }` |
| `GET /api/cadmicro/vehicles/[vehicleId]` | `getCadmicroVehicle()` (paralelo: detail + conductors) | `{ vehicle: VehicleDetail }` |
| `GET /api/cadmicro/invitations` | `listCadmicroInvitations()` | `{ invitations: PendingConductorInvite[] }` |
| `GET /api/cadmicro/catalog/brands` | `listCadmicroVehicleBrands()` | `{ brands: VehicleBrandOption[] }` |
| `GET /api/cadmicro/catalog/models?brand_id=X` | `listCadmicroVehicleModels(brandId)` | `{ models: VehicleModelOption[] }` |
| `GET /api/cadmicro/catalog/colors` | `listCadmicroVehicleColors()` | `{ colors: string[] }` |
| `POST /api/cadmicro/files/signed-url` | GCS SDK | `{ signedUrl, objectUrl }` — URL de escrita (upload) |
| `POST /api/cadmicro/files/signed-read` | GCS SDK + autorização | `{ signedUrl }` — URL de leitura com TTL 15min |

---

## 6. Server Actions

Em `src/actions/cadmicro/`. Padrão: valida JWT + CPF → Zod → Orval client → `revalidatePath('/carteira')`.

| Função | Arquivo | O que faz | Revalida |
|--------|---------|-----------|----------|
| `createVehicle(payload)` | `create-vehicle.ts` | POST veículo novo | `/carteira`, `/carteira/cadmicro` |
| `updateVehicle(vehicleId, payload)` | `update-vehicle.ts` | PATCH veículo | `/carteira`, `/carteira/cadmicro/{id}` |
| `deleteVehicle(vehicleId)` | `delete-vehicle.ts` | DELETE veículo (proprietário) | `/carteira` |
| `leaveVehicle(vehicleId)` | `leave-vehicle.ts` | Busca conductor_id → DELETE condutor link (condutor) | `/carteira` |
| `inviteConductor(payload)` | `invite-conductor.ts` | POST condutor no veículo | `/carteira`, `/carteira/cadmicro/{id}` |
| `removeConductor(vehicleId, conductorId)` | `remove-conductor.ts` | DELETE condutor link (proprietário) | `/carteira` |
| `respondInvitation(conductorId, status, vehicleId?)` | `respond-invitation.ts` | PATCH invitation accepted/rejected | `/carteira` + invalida queries |

Retorno padrão: `{ success: boolean, error?: string, data?: unknown }`.

---

## 7. React Query — Hooks

Em `src/hooks/cadmicro/`.

### Queries (leitura)

| Hook | Endpoint | staleTime | Retry |
|------|----------|-----------|-------|
| `useCadmicroVehicles()` | `/api/cadmicro/vehicles` | 5min | 1 |
| `useCadmicroVehicle(vehicleId)` | `/api/cadmicro/vehicles/{id}` | 5min | 1 |
| `useCadmicroInvitations()` | `/api/cadmicro/invitations` | 5min | 1 |
| `useCadmicroVehicleBrands()` | `/api/cadmicro/catalog/brands` | 30min | 1 |
| `useCadmicroVehicleModels(brandId)` | `/api/cadmicro/catalog/models?brand_id=X` | 30min | 1 |
| `useCadmicroVehicleColors()` | `/api/cadmicro/catalog/colors` | 30min | 1 |
| `useCadmicroSignedUrl(objectUrl, vehicleId?)` | `/api/cadmicro/files/signed-read` | TTL 15min | — |

### Mutations (escrita)

| Hook | Chama |
|------|-------|
| `useCreateVehicleMutation()` | `createVehicle()` |
| `useUpdateVehicleMutation(vehicleId)` | `updateVehicle()` |
| `useDeleteOrLeaveVehicleMutation()` | `deleteVehicle()` ou `leaveVehicle()` conforme `isConductor` |
| `useInviteConductorMutation(vehicleId)` | `inviteConductor()` |
| `useRemoveConductorMutation(vehicleId)` | `removeConductor()` |
| `useRespondInvitationMutation()` | `respondInvitation()` |

### Query Keys (`src/lib/cadmicro/query-keys.ts`)

```ts
cadmicroVehiclesQueryKey()           → ['cadmicro', 'vehicles']
cadmicroVehicleQueryKey(id)          → ['cadmicro', 'vehicle', id]
cadmicroInvitationsQueryKey()        → ['cadmicro', 'invitations']
cadmicroCatalogBrandsQueryKey()      → ['cadmicro', 'catalog', 'brands']
cadmicroCatalogModelsQueryKey(id)    → ['cadmicro', 'catalog', 'models', id]
cadmicroCatalogColorsQueryKey()      → ['cadmicro', 'catalog', 'colors']
```

---

## 8. Tipos de UI (`src/lib/cadmicro/types.ts`)

```ts
type VehicleType     = 'bicicleta_eletrica' | 'autopropelido' | 'ciclomotor'
type VehicleCategory = 'proprietaria' | 'condutor'

interface WalletVehicle {
  id: string
  displayName: string
  vehicleType: VehicleType
  registrationNumber: string    // formato RJ-E-XXXXXX
  category: VehicleCategory
  photoUrl: string
  conductorId?: string          // presente quando category='condutor'
}

interface VehicleDocument {
  fileName: string
  fileSizeLabel: string         // ex: "1.23MB"
  fileSizeBytes: number
  url: string                   // GCS object URL (não signed)
  verified: true
}

interface VehiclePhoto {
  url: string
  fileName: string
  fileSizeBytes: number
}

interface AuthorizedConductor {
  id: string                    // conductor link ID
  name: string
  cpf: string
  phone: string
  email: string
}

interface VehicleDetail extends WalletVehicle {
  owner: { name, cpf, phone, email }   // enriquecido via RMI pelo backend
  brandModel: string                   // label "Marca Modelo" construído pelo mapper
  brandId: string
  brandOther: string
  modelId: string
  modelOther: string
  color: string
  serialNumber: string
  serialNumberDocument: VehicleDocument
  invoiceDocument: VehicleDocument
  vehiclePhoto: VehiclePhoto
  authorizedConductors: AuthorizedConductor[]
}

interface PendingConductorInvite {
  id: string                           // conductor link ID
  inviterDisplayName: string           // primeiro nome do proprietário
  vehicleDisplayName: string
  vehicleId: string
  invitedAt: string                    // ISO timestamp — ordena por mais recente
}

interface VehicleBrandOption {
  id: string
  name: string
  isOther?: boolean                    // true = sentinel "Outro"
}

interface VehicleModelOption {
  id: string
  brand_id: string
  name: string
  vehicle_type: VehicleType
  isOther?: boolean
}
```

---

## 9. Status de condutor (`ModelsConductorStatus`)

```ts
'pending'   // convite enviado, aguardando resposta
'accepted'  // condutor ativo no veículo
'rejected'  // condutor recusou
'revoked'   // proprietário removeu ou condutor saiu
```

---

## 10. Zod Schemas de validação

### Action schemas (`src/lib/cadmicro/action-schemas.ts`)

**`createVehiclePayloadSchema`** — validação server-side do POST:
- `display_name`: 1–50 chars
- `brand_id / brand_other / model_id / model_other`: catálogo XOR texto livre (superRefine)
- `vehicle_type`: obrigatório quando não há `brand_id` ou `model_id` (fluxo "Outro")
- `color`: string não-vazia
- `serial_number`: 4–40 chars
- `serial_number_photo_url` / `vehicle_photo_url`: GCS URL obrigatória
- `has_invoice: boolean` — se `true`, `invoice_photo_url` obrigatória
- `self_declaration: true` (literal)
- `owner_phone` / `owner_email`: opcionais (string)

**`updateVehiclePayloadSchema`** — igual sem `self_declaration`

**`inviteConductorPayloadSchema`**:
- `vehicle_id`: string não-vazia
- `cpf`: `/^\d{11}$/`
- `name`: 1–120 chars
- `email`: email válido

**`invitationResponseStatusSchema`**: `z.enum(['accepted', 'rejected'])`

### Page schema — cadastro (`src/app/.../adicionar-veiculo/schema.ts`)

Validação client-side do formulário de 2 slides. Inclui mesmas regras acima mais refinamentos de UX (mensagens em PT-BR).

### Page schema — convite (`src/app/.../adicionar-condutor/schema.ts`)

```ts
conductorInviteFormSchema = z.object({
  name:  z.string().min(1).max(120),
  cpf:   z.string().refine(v => digitsOnly(v).length === 11),
  email: z.string().email(),
})
```

---

## 11. Upload de arquivos — GCS

**Tipos permitidos:** PNG, JPEG, PDF (`image/png`, `image/jpeg`, `image/jpg`, `application/pdf`)  
**Tamanho máximo:** 7MB  
**Kinds:** `serial` | `vehicle` | `invoice`  
**URL persistida:** sempre `https://storage.googleapis.com/...` (nunca `blob:`)  
**TTL signed-read:** 15min

Fluxo de upload:
1. Browser valida MIME + tamanho
2. `POST /api/cadmicro/files/signed-url` com `{ contentType, kind }` → `{ signedUrl, objectUrl }`
3. Browser `PUT` direto ao GCS com `Content-Type` header
4. RHF salva `objectUrl`; preview usa `blob:` local

Fluxo de leitura (documentos no detalhe do veículo):
1. `POST /api/cadmicro/files/signed-read` com `{ objectUrl, vehicleId? }` → `{ signedUrl }`
2. `window.open(signedUrl)` ou viewer de PDF com URL com TTL 15min

---

## 12. Catálogo de marcas e modelos — lógicas especiais

Três fluxos suportados pelo backend:

| Fluxo | brand_id | brand_other | model_id | model_other | vehicle_type |
|-------|----------|-------------|----------|-------------|--------------|
| Catálogo | ✓ | null | ✓ | null | — (vem do modelo) |
| Híbrido | ✓ | null | null | ✓ | obrigatório |
| Livre ("Outro") | null | ✓ | null | ✓ | obrigatório |

`isOther: true` nos options indica o sentinel "Outro" (id fixo no catálogo).  
Helpers: `isOtherBrand(brandId)` e `isOtherModel(modelId)` em `src/lib/cadmicro/catalog-constants.ts`.

---

## 13. Dados do proprietário: RMI vs Autodeclaração

### Situação atual

A `page.tsx` de `adicionar-veiculo` chama `getDalCitizenCpf(cpf)` (endpoint RMI `GET /citizen/{cpf}`) e extrai `nome`, `telefone`, `email` para preencher o formulário de forma read-only. Flags `phoneNeedsUpdate` e `emailNeedsUpdate` são calculadas pela data de atualização (< 6 meses → ok).

### Cidadão com dados no RMI (cidadão do RJ)

Dados chegam preenchidos e são imutáveis no fluxo. `owner_name/phone/email` são enriquecidos automaticamente pelo backend da mobilidade — não precisam ser enviados no body do POST.

### Cidadão sem dados no RMI (fora do RJ)

**Não há lógica atual para este caso.** Os campos ficam vazios. A `ModelsCitizen` tem `nascimento.uf` e `nascimento.municipio_id` que podem ser usados para detectar se é cidadão do RJ, mas o frontend não usa isso hoje.

**Decisão para o redesign:** tratar como **autodeclaração** — campos ficam editáveis quando o RMI não retorna os dados. Os campos de autodeclaração na `ModelsCitizen` são: `nome_exibicao`, `deficiencia`, `escolaridade`, `genero`, `renda_familiar`. Para data de nascimento, o campo no RMI é `nascimento.data`.

### Validação de idade mínima

`ModelsCitizen.menor_idade: boolean` existe no RMI. **Não está sendo verificado no frontend** no fluxo de convite de condutor. A API retorna erro (HTTP 4xx) se tentar convidar menor de idade, mas sem mensagem amigável no UI. O redesign deve tratar esse caso.

---

## 14. Regras de circulação (`src/lib/cadmicro/circulation-rules.ts`)

Exibidas como accordion na aba do detalhe do veículo. São hardcoded (não vêm de API):

1. **Calçadas** — máx 6 km/h, com autorização local
2. **Ciclovias/Ciclofaixas** — bicicletas elétricas e autopropelidos sim; ciclomotores não
3. **Ruas e Avenidas (até 40 km/h)** — autopropelidos e bicicletas elétricas (sem ciclovia); ciclomotores normalmente
4. **Vias Rápidas e Rodovias** — ciclomotores proibidos (exceto com acostamento); elétricos nunca

---

## 15. Componentes compartilhados (`src/app/components/cadmicro/`)

| Componente | Onde é usado | O que faz |
|------------|-------------|-----------|
| `pending-invite-accordion.tsx` | `wallet-content.tsx` | Lista convites pendentes; exibe até `maxVisible` items |
| `accept-invite-drawer.tsx` | accordion | Drawer confirmação "Aceitar convite?" |
| `decline-invite-drawer.tsx` | accordion | Drawer confirmação "Recusar convite?" |
| `vehicle-invite-accepted-drawer.tsx` | accordion | Drawer pós-aceitação com link para ver veículo |
| `document-file-card.tsx` | `verified-document-section.tsx` | Card de documento (serial/NF) com botão abrir |
| `pdf-preview-dialog.tsx` | `vehicle-card-photo-gallery.tsx` | Dialog PDF lazy (SSR-safe, sem DOMMatrix) |
| `pdf-document-viewer.tsx` | dialog | Viewer PDF com react-pdf |

---

## 16. Componentes internos do fluxo

### Adicionar veículo (`src/app/.../cadmicro/adicionar-veiculo/`)

```
VehicleRegistrationFlow.tsx       ← 'use client', Swiper de 2 slides
├── vehicle-info-slide.tsx        ← Slide 1: nome, marca, modelo, tipo, cor
│   └── vehicle-info-fields.tsx  ← RHF bindings para marca/modelo/cor
│       └── select-option-drawer-content.tsx ← picker bottom-sheet
│           └── serial-number-info-drawer.tsx  ← help "onde fica o serial?"
└── serial-photos-slide.tsx       ← Slide 2: upload de 3 fotos
    └── serial-photos-fields.tsx ← RHF bindings para 3 file-upload-fields
        └── file-upload-field.tsx ← preview + upload GCS
vehicle-registered-drawer.tsx     ← sucesso pós-submit
```

### Detalhe do veículo (`src/app/.../cadmicro/[vehicleId]/components/`)

```
vehicle-detail-page.tsx
├── vehicle-detail-loading.tsx      ← skeleton
└── vehicle-detail-accordion.tsx    ← abas
    ├── general-info-section.tsx    ← placa, serial, marca/modelo
    ├── vehicle-card-photo-gallery.tsx
    ├── verified-document-section.tsx  ← serial + NF com signed-read
    ├── authorized-conductors-section.tsx
    │   └── remove-conductor-drawer.tsx
    └── circulation-rules-section.tsx
vehicle-action-tiles.tsx            ← botões Editar, Adicionar Condutor, Sair/Deletar
leave-vehicle-drawer.tsx            ← confirmação sair/deletar
```

### Editar veículo (`src/app/.../cadmicro/[vehicleId]/editar/`)

```
page.tsx                  ← Server: busca veículo + valida que é proprietário
vehicle-edit-form.tsx     ← 'use client', RHF pré-preenchido
schema.ts                 ← Zod page schema (mesmas regras do create)
```

### Convidar condutor (`src/app/.../cadmicro/[vehicleId]/adicionar-condutor/`)

```
page.tsx                      ← Server
conductor-invite-flow.tsx     ← 'use client', form
conductor-invited-drawer.tsx  ← sucesso
schema.ts                     ← conductorInviteFormSchema
```

---

## 17. Empty states

| Situação | Comportamento atual |
|----------|---------------------|
| Lista de veículos vazia | Empty state na aba "Veículos" da carteira |
| Nenhum convite pendente | `pending-invite-accordion` não renderiza |
| Detalhe sem condutores | `authorized-conductors-section` exibe estado vazio |
| Detalhe sem nota fiscal | `invoiceDocument` tem `url: ''` — section oculta/desabilitada |

---

## 18. Mapeador RMI → UI (`src/lib/cadmicro/mappers.ts`)

Funções principais:

| Função | Entrada → Saída |
|--------|----------------|
| `mapVehicleListItemToWalletVehicle` | `ModelsVehicleListItem` → `WalletVehicle \| null` |
| `mapVehicleDetailToUi` | `ModelsVehicleDetail + conductors[]` → `VehicleDetail \| null` |
| `mapVehicleConductorToAuthorized` | `ModelsVehicleConductor` → `AuthorizedConductor \| null` (só `accepted`) |
| `mapInvitationItemToPending` | `ModelsVehicleInvitationItem` → `PendingConductorInvite \| null` (só `pending`) |
| `mapVehicleBrandToOption` | `ModelsVehicleBrand` → `VehicleBrandOption \| null` |
| `mapVehicleModelToOption` | `ModelsVehicleModel` → `VehicleModelOption \| null` |
| `toApiCreateBody(payload)` | Payload UI → `ModelsVehicleCreateRequest` (strip UI fields) |
| `toApiUpdateBody(payload)` | Payload UI → `ModelsVehicleUpdateRequest` (strip UI fields) |
| `buildBrandModelLabel(item)` | `brand_other \| brand_name + model_other \| model_name` → `"Marca Modelo"` |

---

## 19. Dados do cidadão no model RMI (`ModelsCitizen`)

```ts
interface ModelsCitizen {
  cpf?: string
  nome?: string
  nome_social?: string
  nome_exibicao?: string          // autodeclarado
  menor_idade?: boolean           // flag nativa RMI — útil na validação de condutor
  nascimento?: {
    data?: string                 // ISO date
    municipio?: string
    municipio_id?: string
    uf?: string                   // 'RJ' = carioca
    pais?: string
  }
  email?: ModelsEmail
  telefone?: ModelsTelefone
  endereco?: ModelsEndereco
  genero?: string                 // autodeclarado
  deficiencia?: string            // autodeclarado
  escolaridade?: string           // autodeclarado
  renda_familiar?: string         // autodeclarado
  documentos?: ModelsDocumentos
  saude?: ModelsSaude
  // ...
}
```

`menor_idade` e `nascimento.uf` são os campos relevantes para o redesign (validação de condutor e detecção de cidadão do RJ).

---

## 20. Testes existentes

| Arquivo | O que testa |
|---------|-------------|
| `src/lib/cadmicro/mappers.test.ts` | Mappers RMI → UI |
| `src/lib/cadmicro/gcs.test.ts` | GCS path e URL parsing |
| `src/app/api/cadmicro/files/__tests__/routes-auth.test.ts` | Autenticação nas rotas de arquivo |
| `src/__tests__/cadmicro-pdf-preview-ssr.test.tsx` | SSR sem DOMMatrix do react-pdf |
| `e2e/carteira.spec.ts` | E2E da carteira (inclui aba Veículos) |

---

## 22. Redesign — Andamento

- [ ] Banner na home (convite pendente)
- [x] Página inicial da carteira + invites
- [ ] Adicionar equipamento
- [ ] Informações do equipamento (formulário de cadastro)
- [ ] Equipamento (carteira / card)
- [ ] Outros condutores — adicionar
- [ ] Convite enviado
- [ ] Veículo cadastrado (sucesso)
- [ ] Informações do equipamento 2
- [ ] Editar equipamento

---

## 23. Redesign — O que foi feito (13/dez/2025)

### Componentes alterados

| Arquivo | O que mudou |
|---------|-------------|
| `src/app/components/wallet-content.tsx` | Aba Veículos redesenhada: título "CadMicro" + subtítulo acima do card container; card container `rounded-3xl bg-card border`; header com "Meus equipamentos" + count dinâmico + botão "Adicionar" pill; empty state box pontilhada; grid de cards substituído por `flex-wrap` |
| `src/app/components/wallet-cards/vehicle-card.tsx` | Card redesenhado: `h-50`, fundo `#3C72C4` (fixo por enquanto, cores por tipo virão depois); layout `justify-between` com topo (label + nome) e base (foto 70×70 + campos); campos com label claro/valor bold; `max-w-102.75` + `flex-1` para comportamento responsivo correto |
| `src/app/components/cadmicro/pending-invite-accordion.tsx` | Substituído o `Accordion` do Radix por cards `<button>` simples com `ChevronRightIcon`; clique abre diretamente o `AcceptInviteDrawer`; "Recusar" movido para dentro do drawer via prop `onDecline` (fecha accept → abre decline) |
| `src/app/components/cadmicro/accept-invite-drawer.tsx` | Adicionada prop opcional `onDecline`; quando presente, o botão esquerdo vira "Recusar" e chama `onDecline` em vez de fechar |
| `src/app/components/pending-invite-section.tsx` | Espaçamento ajustado: `pt-2 pb-2` para 8px acima e abaixo dos banners |

### Integrações reutilizadas sem alteração

- **`useCadmicroVehicles` / `useCadmicroInvitations`** — hooks React Query, nenhuma mudança; dados chegam prontos
- **`useCadmicroSignedUrl`** — leitura da foto do veículo na carteira, mantido intacto no `VehicleCardThumbnail`
- **`AcceptInviteDrawer` / `DeclineInviteDrawer` / `VehicleInviteAcceptedDrawer`** — drawers de resposta ao convite, reutilizados sem mudança de lógica
- **`PendingInviteAccordion`** — lógica de mutation (`useRespondInvitationMutation`) e estados de loading/success mantidos; só o JSX de apresentação foi substituído
- **`PendingInviteSection`** — estrutura e lazy load mantidos; só espaçamento ajustado

### Arquivos temporários a deletar antes do merge

- `src/app/components/cadmicro/__DELETAR__mock-data.ts`
- Referências ao mock em `wallet-content.tsx` (marcadas com `// DELETAR`)
- Referências ao mock em `pending-invite-section.tsx` (marcadas com `// DELETAR`)

### Pontos de atenção do redesign feito

- **Cores da carteira por tipo ainda não implementadas** — `VEHICLE_CARD_BG` usa `#3C72C4` para todos os tipos. Quando o design entregar as cores de `bicicleta_eletrica` e `ciclomotor`, basta atualizar o objeto.
- **Foto sem fallback visual** — se `photoUrl` estiver vazio ou o signed-read falhar, o thumbnail fica vazio (fundo `bg-white/15`). O design precisa definir um placeholder.
- **Texto do convite hardcoded** — "Você recebeu um convite de X para ser condutor de um equipamento" não usa `vehicleDisplayName`. O design atual não mostrava o nome do veículo, mas se mudar, já existe o campo `invite.vehicleDisplayName`.

---

## 21. Pontos de atenção para o redesign

1. **Dados do proprietário (RMI vs autodeclaração):** Quando `ModelsCitizen` retorna sem dados (cidadão fora do RJ), os campos de contato ficam vazios. No redesign, campos editáveis devem ser habilitados e o save deve usar os campos de autodeclaração existentes no RMI (`nome_exibicao`, etc.). Para `nascimento.data`, verificar se a RMI já aceita PATCH nesse campo.

2. **Validação de idade no convite:** `menor_idade: boolean` existe no modelo do cidadão. O frontend não verifica hoje — a API retorna 4xx. No redesign, adicionar feedback amigável (mensagem clara antes ou após o erro da API).

3. **Upload GCS:** O `file-upload-field.tsx` usa `blob:` para preview local e `objectUrl` (GCS) para persistir. Não confundir os dois na hora de redesenhar o componente.

4. **Signed-read TTL:** URLs de leitura de documentos expiram em 15min. Se o usuário ficar na página muito tempo, a URL expira. Isso pode precisar de tratamento de UX (re-fetch ao clicar).

5. **Swiper de slides:** O fluxo de cadastro usa `Swiper` para navegar entre os 2 slides (info + fotos). O redesign pode manter ou substituir por uma navegação diferente, mas a lógica de form continua a mesma.

6. **react-pdf SSR:** O viewer de PDF tem guard de SSR (lazy load) para evitar `DOMMatrix is not defined`. Manter esse padrão ao redesenhar o componente.

7. **Condutor sair vs Proprietário deletar:** Usam o mesmo mutation hook (`useDeleteOrLeaveVehicleMutation`) mas actions diferentes. O discriminador é `isConductor`.
