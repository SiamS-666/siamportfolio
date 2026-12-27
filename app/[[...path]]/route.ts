import {serve} from '../../lib/render'
export const dynamic='force-dynamic'
export async function GET(r:Request,c:{params:Promise<{path?:string[]}>}){return serve(r,(await c.params).path?.join('/')||'')}