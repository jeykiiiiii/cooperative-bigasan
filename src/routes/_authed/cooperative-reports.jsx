import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/cooperative-reports")({component:CooperativereportsPage})
export function CooperativereportsPage(){return <Records entity="RiceSale" title="cooperative reports" params={Route.useParams()}/>}
