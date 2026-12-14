import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/collections")({component:CollectionsPage})
export function CollectionsPage(){return <Records entity="Remittance" title="collections" params={Route.useParams()}/>}
