import { redirect } from "next/navigation"
import { LoginForm } from "@/components/fit/LoginForm"
import { readSession } from "@/lib/fit/session"

export default async function LoginPage() {
  if (await readSession()) redirect("/admin/dashboard")
  return <LoginForm />
}
