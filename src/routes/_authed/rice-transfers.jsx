import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/rice-transfers")({component:RicetransfersPage})
export function RicetransfersPage(){return <Records entity="RiceTransfer" title="rice transfers" params={Route.useParams()}/>}
