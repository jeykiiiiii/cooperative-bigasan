import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/reports")({component:ReportsPage})
export function ReportsPage(){return <Records entity="RiceSale" title="reports" params={Route.useParams()}/>}
