import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/transfers")({component:TransfersPage})
export function TransfersPage(){return <Records entity="RiceTransfer" title="transfers" params={Route.useParams()}/>}
