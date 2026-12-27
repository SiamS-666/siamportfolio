import {initialize,seedEditor} from './lib/bootstrap'
import {db} from './lib/db'
try{
 await initialize()
 await seedEditor()
 console.log('Seed complete')
}finally{
 const client:any=db.$client
 if(client.end)await client.end();else await client.close()
}
