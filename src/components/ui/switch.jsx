export function Switch({checked,onCheckedChange,...props}){return <input {...props} type="checkbox" checked={checked} onChange={e=>onCheckedChange(e.target.checked)}/>}
