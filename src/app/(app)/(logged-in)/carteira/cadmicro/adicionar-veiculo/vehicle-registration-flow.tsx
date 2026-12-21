'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import type { Swiper as SwiperType } from 'swiper'
import { Swiper, SwiperSlide } from 'swiper/react'
import { updateUserBirthDate } from '@/actions/update-user-birth-date'
import { ProfileHeaderWrapper } from '@/app/components/profile-header-wrapper'
import { CustomButton } from '@/components/ui/custom/custom-button'
import { useCreateVehicleMutation } from '@/hooks/cadmicro/use-cadmicro-mutations'
import { getAgeFromDateInput } from '@/lib/birth-date'
import { CADMICRO_OWNER_MIN_AGE } from '@/lib/cadmicro/eligibility'
import {
  createVehicleFormSchema,
  isStep1SlideValid,
  isStep2SlideValid,
  toCreateVehiclePayload,
  type VehicleFormData,
} from './schema'
import { SerialPhotosSlide } from './slides/serial-photos-slide'
import { VehicleInfoSlide } from './slides/vehicle-info-slide'
import { VehicleRegisteredDrawer } from './vehicle-registered-drawer'
import { VehicleUnderageDrawer } from './vehicle-underage-drawer'

import 'swiper/css'

export interface VehicleRegistrationOwnerInfo {
  cpf: string
  name: string
  phoneDisplay: string
  emailDisplay: string
  ownerPhone?: string
  ownerEmail?: string
  phoneHasData?: boolean
  emailHasData?: boolean
  phoneNeedsUpdate?: boolean
  emailNeedsUpdate?: boolean
  requiresBirthDate?: boolean
}

interface VehicleRegistrationFlowProps {
  ownerInfo: VehicleRegistrationOwnerInfo
  initialDrawer?: 'success' | 'underage'
}

export function VehicleRegistrationFlow({
  ownerInfo,
  initialDrawer,
}: VehicleRegistrationFlowProps) {
  const router = useRouter()
  const swiperRef = useRef<SwiperType | null>(null)
  const isSubmittingRef = useRef(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [swiperReady, setSwiperReady] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(initialDrawer === 'success')
  const [underageDrawerOpen, setUnderageDrawerOpen] = useState(
    initialDrawer === 'underage'
  )
  const [createdVehicleId, setCreatedVehicleId] = useState('')
  const [isUploadingFiles, setIsUploadingFiles] = useState(false)
  const createMutation = useCreateVehicleMutation()
  const requiresBirthDate = Boolean(ownerInfo.requiresBirthDate)

  const form = useForm<VehicleFormData>({
    resolver: zodResolver(createVehicleFormSchema(requiresBirthDate)),
    mode: 'onChange',
    defaultValues: {
      display_name: '',
      serial_number: '',
      serial_number_photo_url: '',
      serial_number_photo_name: '',
      serial_number_photo_size: undefined,
      has_invoice: null,
      invoice_photo_url: '',
      invoice_photo_name: '',
      invoice_photo_size: undefined,
      self_declaration: false,
      color: '',
      brand_id: '',
      brand_other: '',
      model_id: '',
      model_other: '',
      vehicle_type: undefined,
      vehicle_photo_url: '',
      vehicle_photo_name: '',
      vehicle_photo_size: undefined,
      owner_phone: ownerInfo.ownerPhone,
      owner_email: ownerInfo.ownerEmail,
    },
  })

  const watchedValues = useWatch({ control: form.control })

  useEffect(() => {
    if (!requiresBirthDate) return
    const birthDate = watchedValues.birth_date
    if (!birthDate) return
    const age = getAgeFromDateInput(birthDate)
    if (age !== null && age < CADMICRO_OWNER_MIN_AGE) {
      setUnderageDrawerOpen(true)
    }
  }, [requiresBirthDate, watchedValues.birth_date])

  // Recalcula altura do Swiper quando o conteúdo do slide muda (erros, campos condicionais, uploads).
  useEffect(() => {
    const swiper = swiperRef.current
    if (!swiper || !swiperReady) return

    const slideEl = swiper.slides[currentIndex] as HTMLElement | undefined
    if (!slideEl || typeof ResizeObserver === 'undefined') {
      swiper.updateAutoHeight?.(0)
      return
    }

    const observer = new ResizeObserver(() => {
      swiper.updateAutoHeight?.(0)
    })
    observer.observe(slideEl)

    return () => observer.disconnect()
  }, [currentIndex, swiperReady])

  const goToNext = useCallback(() => {
    swiperRef.current?.slideNext()
    window.scrollTo({ top: 0 })
  }, [])

  const handleBack = useCallback(() => {
    if (currentIndex === 0) {
      router.back()
      return
    }
    swiperRef.current?.slidePrev()
    window.scrollTo({ top: 0 })
  }, [currentIndex, router])

  const isSlide1Valid = useCallback(
    () => isStep1SlideValid(watchedValues, requiresBirthDate),
    [watchedValues, requiresBirthDate]
  )

  const isSlide2Valid = useCallback(
    () => isStep2SlideValid(watchedValues),
    [watchedValues]
  )

  const isLastSlide = currentIndex === 1
  const isPending = createMutation.isPending
  const contactNeedsUpdate =
    Boolean(ownerInfo.phoneNeedsUpdate) || Boolean(ownerInfo.emailNeedsUpdate)

  const handleSubmit = useCallback(async () => {
    if (isSubmittingRef.current) return
    isSubmittingRef.current = true

    try {
      if (contactNeedsUpdate) {
        toast.error('Atualize seu celular e e-mail para continuar o cadastro')
        return
      }

      const isValid = await form.trigger()
      if (!isValid) return

      const data = form.getValues()

      if (requiresBirthDate) {
        if (!data.birth_date) {
          toast.error(
            'Informe sua data de nascimento para continuar o cadastro'
          )
          return
        }
        const declaredAge = getAgeFromDateInput(data.birth_date)
        if (declaredAge !== null && declaredAge < CADMICRO_OWNER_MIN_AGE) {
          setUnderageDrawerOpen(true)
          return
        }
        try {
          await updateUserBirthDate(data.birth_date)
        } catch {
          toast.error('Não foi possível salvar a data de nascimento')
          return
        }
      }

      const payload = toCreateVehiclePayload(data)

      try {
        const result = await createMutation.mutateAsync(payload)
        if (!result.success || !result.data?.id) {
          const msg = result.error ?? ''
          if (
            msg.includes('18') ||
            msg.toLowerCase().includes('menor') ||
            msg.toLowerCase().includes('idade')
          ) {
            setUnderageDrawerOpen(true)
            return
          }
          toast.error(msg || 'Não foi possível cadastrar o equipamento')
          return
        }

        setCreatedVehicleId(result.data.id)
        setDrawerOpen(true)
      } catch {
        toast.error('Não foi possível cadastrar o equipamento')
      }
    } finally {
      isSubmittingRef.current = false
    }
  }, [form, createMutation, requiresBirthDate, contactNeedsUpdate])

  const STEP_LABELS = ['Adicionar Equipamento', 'Informações do Equipamento']

  return (
    <div className="min-h-screen w-full bg-background">
      <ProfileHeaderWrapper />

      <div className="max-w-4xl mx-auto pb-12">
        <div className="px-4 pb-6 pt-4">
          <h1 className="text-2xl font-semibold leading-8 tracking-normal text-foreground">
            {STEP_LABELS[currentIndex]}
          </h1>
          <p className="text-sm font-normal leading-5 text-muted-foreground">
            Passo {currentIndex + 1} de 2
          </p>
        </div>

        <Swiper
          allowTouchMove={false}
          initialSlide={0}
          autoHeight
          onSwiper={swiper => {
            swiperRef.current = swiper
            setSwiperReady(true)
          }}
          onSlideChange={swiper => setCurrentIndex(swiper.activeIndex)}
          style={{ overflow: 'hidden' }}
        >
          <SwiperSlide key="vehicle-info" className="h-auto!">
            <VehicleInfoSlide
              form={form}
              ownerName={ownerInfo.name}
              phoneDisplay={ownerInfo.phoneDisplay}
              emailDisplay={ownerInfo.emailDisplay}
              phoneHasData={ownerInfo.phoneHasData}
              emailHasData={ownerInfo.emailHasData}
              phoneNeedsUpdate={ownerInfo.phoneNeedsUpdate}
              emailNeedsUpdate={ownerInfo.emailNeedsUpdate}
              requiresBirthDate={ownerInfo.requiresBirthDate}
              onUploadingChange={setIsUploadingFiles}
              onBack={handleBack}
              onContinue={goToNext}
              continueDisabled={
                !isSlide1Valid() || isUploadingFiles || contactNeedsUpdate
              }
              continueLoading={false}
            />
          </SwiperSlide>

          <SwiperSlide key="equipment-info" className="h-auto!">
            <SerialPhotosSlide
              form={form}
              onUploadingChange={setIsUploadingFiles}
            />
          </SwiperSlide>
        </Swiper>

        {isLastSlide && (
          <div className="mt-8 flex w-full gap-2 px-4">
            <CustomButton
              onClick={handleBack}
              disabled={isPending}
              size="xl"
              fullWidth
              variant="card"
              className="flex-1"
            >
              Voltar
            </CustomButton>
            <CustomButton
              onClick={handleSubmit}
              disabled={
                !isSlide2Valid() ||
                isPending ||
                isUploadingFiles ||
                contactNeedsUpdate
              }
              loading={isPending}
              size="xl"
              fullWidth
              variant={
                !isSlide2Valid() ||
                isPending ||
                isUploadingFiles ||
                contactNeedsUpdate
                  ? 'card'
                  : 'primary'
              }
              className="flex-1"
            >
              Continuar
            </CustomButton>
          </div>
        )}
      </div>

      <VehicleRegisteredDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        vehicleId={createdVehicleId}
      />
      <VehicleUnderageDrawer
        open={underageDrawerOpen}
        onOpenChange={setUnderageDrawerOpen}
      />
    </div>
  )
}
