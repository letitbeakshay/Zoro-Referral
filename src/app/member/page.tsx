// src/app/member/page.tsx
"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, Phone, Search, Users, AlertCircle, Camera, Check, Upload, Mail, Hash } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/toast"

export default function MemberPage() {
  const router = useRouter()
  const { toast } = useToast()
  
  // Navigation Mode
  const [mode, setMode] = React.useState<"lookup" | "register">("lookup")
  
  // Lookup Form States
  const [phone, setPhone] = React.useState("")
  const [lookupLoading, setLookupLoading] = React.useState(false)
  const [notFound, setNotFound] = React.useState(false)

  // Registration Form States
  const [regName, setRegName] = React.useState("")
  const [regPhone, setRegPhone] = React.useState("")
  const [regEmail, setRegEmail] = React.useState("")
  const [regMembershipId, setRegMembershipId] = React.useState("")
  const [avatarBase64, setAvatarBase64] = React.useState("")
  const [imagePreview, setImagePreview] = React.useState("")
  const [regLoading, setRegLoading] = React.useState(false)
  
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  // Handler: Image Upload + Compression via Canvas
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 8 * 1024 * 1024) {
      toast({
        type: "error",
        message: "Image must be smaller than 8MB.",
      })
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement("canvas")
        const ctx = canvas.getContext("2d")
        
        // Downscale to optimized square avatar size (160x160)
        const size = 160
        canvas.width = size
        canvas.height = size
        
        if (ctx) {
          // Crop center square
          const minSide = Math.min(img.width, img.height)
          const sx = (img.width - minSide) / 2
          const sy = (img.height - minSide) / 2
          
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
          
          // Store compressed JPEG base64 (small size)
          const compressed = canvas.toDataURL("image/jpeg", 0.85)
          setAvatarBase64(compressed)
          setImagePreview(compressed)
        }
      }
      img.src = event.target?.result as string
    }
    reader.readAsDataURL(file)
  }

  // Handler: Member Lookup Submission
  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    const cleanPhone = phone.trim()
    if (!cleanPhone) {
      toast({
        type: "error",
        message: "Please enter your phone number.",
      })
      return
    }

    setLookupLoading(true)
    setNotFound(false)

    try {
      const response = await fetch(`/api/member?phone=${encodeURIComponent(cleanPhone)}`)
      const data = await response.json()

      if (response.ok && data.member) {
        toast({
          type: "success",
          message: "Welcome back! Referral code found.",
        })
        router.push(`/member/success?code=${data.member.referralCode}&name=${encodeURIComponent(data.member.name)}`)
      } else {
        setNotFound(true)
        toast({
          type: "error",
          message: data.error || "We couldn't find your membership.",
        })
      }
    } catch (error) {
      console.error("Lookup error:", error)
      toast({
        type: "error",
        message: "Failed to connect. Please check your connection and try again.",
      })
    } finally {
      setLookupLoading(false)
    }
  }

  // Handler: Member Self-Registration Submission
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!regName.trim()) {
      toast({ type: "error", message: "Name is required." })
      return
    }
    if (!regPhone.trim()) {
      toast({ type: "error", message: "Phone number is required." })
      return
    }

    setRegLoading(true)

    try {
      const response = await fetch("/api/member/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName,
          phone: regPhone,
          email: regEmail || null,
          membershipId: regMembershipId || null,
          avatar: avatarBase64 || null,
        }),
      })

      const data = await response.json()

      if (response.ok && data.member) {
        toast({
          type: "success",
          message: "Account created! Referral code generated successfully.",
        })
        try {
          if (avatarBase64) sessionStorage.setItem(`photo:${data.member.referralCode}`, avatarBase64)
        } catch {
          // Storage is blocked, so the next page shows no photo
        }
        router.push(`/member/success?code=${data.member.referralCode}&name=${encodeURIComponent(data.member.name)}`)
      } else {
        toast({
          type: "error",
          message: data.error || "Failed to register. Please check your input details.",
        })
      }
    } catch (err) {
      console.error("Registration error:", err)
      toast({
        type: "error",
        message: "An unexpected error occurred. Please try again.",
      })
    } finally {
      setRegLoading(false)
    }
  }

  return (
    <div className="flex flex-col min-h-screen bg-linear-to-b from-background to-emerald-50/5 dark:to-emerald-950/2">
      {/* Header */}
      <header className="px-6 py-5 flex items-center border-b border-border bg-card/60 backdrop-blur-md sticky top-0 z-10">
        <Link href="/refer" className="mr-4 p-2 rounded-lg hover:bg-muted transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <span className="font-bold text-lg tracking-tight">
          {mode === "lookup" ? "Existing Member Lookup" : "Referral Program Registration"}
        </span>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex flex-col justify-center px-4 py-8 max-w-md mx-auto w-full">
        <Card className="shadow-xl premium-shadow border-border/40">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto p-3 rounded-full bg-emerald-50 text-primary dark:bg-emerald-950/50 dark:text-emerald-300 w-fit">
              <Users className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl font-extrabold">Zoro Member Portal</CardTitle>
            <CardDescription>
              {mode === "lookup" 
                ? "Enter your details to retrieve your unique referral link."
                : "Register yourself to instantly unlock rewards and invite friends."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Mode Selector Toggle */}
            <div className="flex bg-muted/60 p-1 rounded-xl gap-1 mb-6 border border-border/30">
              <button
                type="button"
                onClick={() => { setMode("lookup"); setNotFound(false) }}
                className={`flex-1 text-xs py-2 rounded-lg font-bold transition-all ${
                  mode === "lookup"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                }`}
              >
                Lookup Code
              </button>
              <button
                type="button"
                onClick={() => setMode("register")}
                className={`flex-1 text-xs py-2 rounded-lg font-bold transition-all ${
                  mode === "register"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                }`}
              >
                Register Program
              </button>
            </div>

            {/* CASE 1: Lookup Form */}
            {mode === "lookup" && (
              notFound ? (
                <div className="space-y-4 animate-in fade-in-50 duration-200">
                  <div className="flex items-start gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-100 text-rose-800 dark:bg-rose-950/40 dark:border-rose-900/30 dark:text-rose-200">
                    <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" />
                    <p className="text-sm font-medium leading-relaxed">
                      We couldn't find your membership details. If you haven't joined the program yet, click "Register Program" to sign up!
                    </p>
                  </div>
                  <div className="grid gap-2">
                    <Button variant="outline" onClick={() => setNotFound(false)} className="rounded-xl">
                      Try Different Number
                    </Button>
                    <Button onClick={() => setMode("register")} className="rounded-xl">
                      Register as New Member
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleLookupSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="phone" className="text-sm font-semibold block">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-3.5 h-4 w-4 opacity-50" />
                      <Input
                        id="phone"
                        type="tel"
                        placeholder="e.g. 9999999999"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="pl-10 rounded-xl"
                        required
                        disabled={lookupLoading}
                      />
                    </div>
                  </div>

                  <Button type="submit" className="w-full rounded-xl" disabled={lookupLoading}>
                    {lookupLoading ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></span>
                        Searching...
                      </span>
                    ) : (
                      <span className="flex items-center justify-center gap-2">
                        <Search className="h-4 w-4" />
                        Find My Code
                      </span>
                    )}
                  </Button>
                </form>
              )
            )}

            {/* CASE 2: Register Form */}
            {mode === "register" && (
              <form onSubmit={handleRegisterSubmit} className="space-y-5">
                {/* Profile Image Uploader */}
                <div className="flex flex-col items-center justify-center gap-2 py-1">
                  <div className="relative group">
                    <div className="h-24 w-24 rounded-full overflow-hidden border-2 border-primary/20 bg-muted/50 flex items-center justify-center relative shadow-inner">
                      {imagePreview ? (
                        <img src={imagePreview} alt="Avatar Preview" className="h-full w-full object-cover" />
                      ) : (
                        <Camera className="h-8 w-8 text-muted-foreground opacity-50" />
                      )}
                    </div>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleImageChange}
                      accept="image/*"
                      className="hidden"
                    />
                    {imagePreview && (
                      <button
                        type="button"
                        onClick={() => { setImagePreview(""); setAvatarBase64("") }}
                        className="absolute -top-1 -right-1 p-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-md text-xs font-bold border-2 border-card"
                        title="Remove Photo"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  <Button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    variant="outline"
                    size="sm"
                    className="rounded-xl border-dashed h-9 px-3"
                    disabled={regLoading}
                  >
                    <Upload className="h-3.5 w-3.5 mr-2" />
                    {imagePreview ? "Change Photo" : "Upload Photo"}
                  </Button>
                  <p className="text-[10px] text-muted-foreground">
                    Format: JPG/PNG, auto-cropped to square avatar
                  </p>
                </div>

                {/* Name field */}
                <div className="space-y-1.5">
                  <label htmlFor="regName" className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                    Full Name
                  </label>
                  <div className="relative">
                    <Users className="absolute left-3.5 top-3.5 h-4 w-4 opacity-50" />
                    <Input
                      id="regName"
                      type="text"
                      placeholder="e.g. Rahul Sharma"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      className="pl-10 rounded-xl"
                      required
                      disabled={regLoading}
                    />
                  </div>
                </div>

                {/* Phone field */}
                <div className="space-y-1.5">
                  <label htmlFor="regPhone" className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-3.5 h-4 w-4 opacity-50" />
                    <Input
                      id="regPhone"
                      type="tel"
                      placeholder="e.g. 9999999999"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      className="pl-10 rounded-xl"
                      required
                      disabled={regLoading}
                    />
                  </div>
                </div>

                {/* Email field */}
                <div className="space-y-1.5">
                  <label htmlFor="regEmail" className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                    Email Address <span className="text-[10px] font-normal text-muted-foreground/80">(Optional)</span>
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3.5 h-4 w-4 opacity-50" />
                    <Input
                      id="regEmail"
                      type="email"
                      placeholder="e.g. rahul@gmail.com"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="pl-10 rounded-xl"
                      disabled={regLoading}
                    />
                  </div>
                </div>

                {/* Membership ID field */}
                <div className="space-y-1.5">
                  <label htmlFor="regMembershipId" className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                    Gym Membership ID <span className="text-[10px] font-normal text-muted-foreground/80">(Optional)</span>
                  </label>
                  <div className="relative">
                    <Hash className="absolute left-3.5 top-3.5 h-4 w-4 opacity-50" />
                    <Input
                      id="regMembershipId"
                      type="text"
                      placeholder="e.g. ZORO-5582"
                      value={regMembershipId}
                      onChange={(e) => setRegMembershipId(e.target.value)}
                      className="pl-10 rounded-xl"
                      disabled={regLoading}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full rounded-xl" disabled={regLoading}>
                  {regLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></span>
                      Registering...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <Check className="h-4 w-4" />
                      Create My Referral Code
                    </span>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
