import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/sales-record")({component:SalesrecordPage})
export function SalesrecordPage(){return <Records entity="RiceSale" title="sales record" params={Route.useParams()}/>}
