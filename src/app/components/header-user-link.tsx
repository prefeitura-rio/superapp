'use client'

import Image from 'next/image'
import Link from 'next/link'
import { UserIcon } from '@/assets/icons'
import { Skeleton } from '@/components/ui/skeleton'
import { buildAuthUrl } from '@/constants/url'
import { sendGAEvent } from '@/lib/analytics/send-ga-event'
import { GlobalMenuTrigger } from './global-menu/global-menu-trigger'

interface HeaderUserLinkProps {
  userName: string
  isLoggedIn: boolean
  userAvatarUrl?: string | null
  userAvatarName?: string | null
  isLoading?: boolean
  returnUrl?: string
  hideAvatar?: boolean
}

export default function HeaderUserLink({
  userName,
  isLoggedIn,
  userAvatarUrl,
  userAvatarName,
  isLoading = false,
  returnUrl = '/',
  hideAvatar = false,
}: HeaderUserLinkProps) {
  const handleClick = () => {
    if (isLoggedIn) {
      sendGAEvent('event', 'user_profile_header_cta', {
        event_timestamp: new Date().toISOString(),
      })
    } else {
      sendGAEvent('event', 'ola_visitante_cta', {
        event_timestamp: new Date().toISOString(),
      })
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center space-x-2">
        {!hideAvatar && <Skeleton className="rounded-full h-11 w-11" />}
        <Skeleton className="rounded-full h-11 w-11" />
      </div>
    )
  }

  const profileHref = isLoggedIn ? '/meu-perfil' : buildAuthUrl(returnUrl)

  const profileContent = (
    <>
      {!isLoggedIn && (
        <span className="text-sm font-normal text-muted-foreground">
          Faça seu login
        </span>
      )}
      <div className="rounded-full bg-card hover:bg-secondary active:bg-secondary transition-colors w-11 h-11 flex items-center justify-center overflow-hidden shrink-0">
        {isLoggedIn && userAvatarUrl ? (
          <Image
            src={userAvatarUrl}
            alt={userAvatarName || 'Avatar do usuário'}
            width={48}
            height={48}
            className="w-full h-full rounded-full object-cover"
          />
        ) : (
          <UserIcon className="h-5 w-5" />
        )}
      </div>
    </>
  )

  return (
    <div className="flex items-center space-x-2">
      {!hideAvatar &&
        (isLoggedIn ? (
          <Link
            href={profileHref}
            className="flex items-center space-x-3"
            onClick={handleClick}
          >
            {profileContent}
          </Link>
        ) : (
          // `<a>`, não `<Link>`: o login é uma rota que redireciona a outro
          // site, então a navegação é completa e sem pré-carregamento.
          <a
            href={profileHref}
            className="flex items-center space-x-3"
            onClick={handleClick}
          >
            {profileContent}
          </a>
        ))}
      {/* Menu global: o mesmo em todas as telas, logado ou não. */}
      <GlobalMenuTrigger />
    </div>
  )
}
