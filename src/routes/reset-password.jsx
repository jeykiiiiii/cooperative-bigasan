import {createFileRoute} from "@tanstack/react-router"
import {LoginPage} from "@/components/auth/LoginPage"
export const Route=createFileRoute("/reset-password")({ssr:false,component:()=> <LoginPage mode="reset"/>})
