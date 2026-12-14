import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/scan")({component:ScanPage})
export function ScanPage(){return <Records entity="Scan" title="scan" params={Route.useParams()}/>}
