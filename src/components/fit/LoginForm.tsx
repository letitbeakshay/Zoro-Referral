"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Lock, Mail, Dumbbell, ShieldAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/toast"
import { StatusStrip } from "./StatusStrip"

export function LoginForm() {
  const router = useRouter()
  const { toast } = useToast()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [loading, setLoading] = React.useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email.trim() || !password) {
      toast({
        type: "error",
        message: "Please enter both email and password.",
      })
      return
    }

    setLoading(true)

    try {
      const { createClient } = await import("@/lib/supabase/client")
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password,
      })

      if (error) {
        toast({
          type: "error",
          message: error.message || "Invalid login credentials.",
        })
      } else if (data.session) {
        const response = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: data.session.access_token }),
        })
        // This phone has its own session now, so Supabase's isn't needed.
        void supabase.auth.signOut({ scope: "local" })
        if (response.status === 403) {
          router.replace("/no-access")
        } else if (!response.ok) {
          toast({ type: "error", message: "Couldn't sign you in. Please try again." })
        } else {
          router.replace("/admin/dashboard")
          router.refresh()
        }
      }
    } catch (err: any) {
      console.error("Login exception:", err)
      toast({
        type: "error",
        message: err?.message || "An unexpected error occurred. Please try again.",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div data-fit className="flex flex-col min-h-dvh bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <StatusStrip />
      {/* Header */}
      <header className="px-6 py-5 flex items-center bg-[#333337] text-white sticky top-[env(safe-area-inset-top)] z-10">
        <span className="font-bold text-lg tracking-tight">Zoro Fit</span>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex flex-col justify-center px-4 py-8 max-w-md mx-auto w-full">
        <Card className="shadow-xl premium-shadow border-primary/10">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto p-3 rounded-full bg-primary text-primary-foreground w-fit">
              <Dumbbell className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl font-extrabold">Sign in to Zoro Fit</CardTitle>
            <CardDescription>
              Manage your gym's leads, members and referrals.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="email" className="text-sm font-semibold block">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 h-4 w-4 opacity-50" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@yourgym.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="text-sm font-semibold">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      toast({
                        type: "info",
                        message: "Ask your gym's owner to reset your password.",
                      })
                    }
                    className="text-xs text-primary hover:underline font-medium"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 h-4 w-4 opacity-50" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full rounded-xl mt-4" disabled={loading}>
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></span>
                    Signing in...
                  </span>
                ) : (
                  "Sign in"
                )}
              </Button>
            </form>

            <div className="mt-6 flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 text-amber-800 dark:text-amber-200 text-xs leading-relaxed font-medium">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Authorized access only. All actions on this portal are tracked and logged in the system audit registry.
              </span>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
