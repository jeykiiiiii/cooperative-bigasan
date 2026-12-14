import * as D from "@radix-ui/react-dialog"
export const Dialog=D.Root, DialogTitle=D.Title, DialogDescription=D.Description
export const DialogHeader=props=><header {...props}/>, DialogFooter=props=><footer {...props}/>
export function DialogContent({children,className}){return <D.Portal><D.Overlay className="fixed inset-0 z-40 bg-black/40"/><D.Content className={"fixed top-1/2 left-1/2 z-50 w-[94%] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white p-6 "+className}>{children}<D.Close className="absolute right-4 top-3">×</D.Close></D.Content></D.Portal>}
