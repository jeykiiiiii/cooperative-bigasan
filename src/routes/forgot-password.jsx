import {createFileRoute} from "@tanstack/react-router"
import {LoginPage} from "@/components/auth/LoginPage"
export const Route=createFileRoute("/forgot-password")({ssr:false,component:()=> <LoginPage mode="forgot"/>})
