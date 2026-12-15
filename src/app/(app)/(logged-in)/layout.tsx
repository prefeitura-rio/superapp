import { AuthHeaderProvider } from '@/providers/auth-header-provider'

export default async function PrivateLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <AuthHeaderProvider>
      <div>
        <main>{children}</main>
      </div>
    </AuthHeaderProvider>
  )
}
