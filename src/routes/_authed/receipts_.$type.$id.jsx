import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/receipts_/$type/$id")({component:Receipts_typeidPage})
export function Receipts_typeidPage(){return <Records entity="Receipt" title="receipts_.$type.$id" params={Route.useParams()}/>}
