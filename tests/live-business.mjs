// Runs only against a newly created local MongoDB directory and synthetic records.
// Requires CARESYNC_SERVER_DIR and MONGOD_PATH. Data is retained for inspection.
import {randomUUID,randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {mkdtemp,readFile,access} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseEnv} from 'node:util'
import {createServer} from 'node:net'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const serverDir=process.env.CARESYNC_SERVER_DIR && resolve(process.env.CARESYNC_SERVER_DIR)
const mongod=process.env.MONGOD_PATH && resolve(process.env.MONGOD_PATH)
if(!serverDir||!mongod)throw Error('Set CARESYNC_SERVER_DIR and MONGOD_PATH to local paths.')
await access(mongod)
const require=createRequire(join(serverDir,'package.json'))
const {MongoClient}=require('mongodb')
const load=file=>import(pathToFileURL(join(serverDir,file)).href)
const [{config},{connect},{createApp}]=await Promise.all([
  load('src/config.ts'),load('src/database.ts'),load('src/app.ts')
])
async function freePort(){
  const socket=createServer()
  socket.listen(0,'127.0.0.1')
  await once(socket,'listening')
  const port=socket.address().port
  await new Promise(resolve=>socket.close(resolve))
  return port
}
async function stop(child){
  if(!child||child.exitCode!==null)return
  const exited=once(child,'exit')
  child.kill()
  await exited
}
const dir=await mkdtemp(join(tmpdir(),'caresync-business-'))
const mongoPort=await freePort(),apiPort=await freePort(),webPort=await freePort()
const origin='http://127.0.0.1:'+webPort
const uri='mongodb://127.0.0.1:'+mongoPort+'/?replicaSet=caresyncLocal'
let mongo,connection,api,web,browser,bootstrap
let stage='database startup'
try{
  mongo=spawn(mongod,['--bind_ip','127.0.0.1','--port',String(mongoPort),'--dbpath',dir,
    '--replSet','caresyncLocal','--logpath',join(dir,'mongo.log')],{windowsHide:true,stdio:'ignore'})
  const deadline=Date.now()+40000
  while(true){
    try{
      bootstrap=new MongoClient('mongodb://127.0.0.1:'+mongoPort+'/?directConnection=true',{serverSelectionTimeoutMS:1000})
      await bootstrap.connect()
      break
    }catch{
      await bootstrap?.close()
      if(Date.now()>deadline||mongo.exitCode!==null)throw Error('Database startup failed')
    }
  }
  await bootstrap.db('admin').command({replSetInitiate:{_id:'caresyncLocal',
    members:[{_id:0,host:'127.0.0.1:'+mongoPort}]}})
  while(!(await bootstrap.db('admin').command({hello:1})).isWritablePrimary){
    if(Date.now()>deadline)throw Error('Database primary unavailable')
    await new Promise(r=>setTimeout(r,250))
  }
  await bootstrap.close();bootstrap=undefined
  stage='application startup'
  const defaults=parseEnv(await readFile(join(serverDir,'.env.example'),'utf8'))
  const settings=config({...defaults,NODE_ENV:'test',PORT:String(apiPort),CLIENT_URL:origin,
    ALLOWED_ORIGINS:origin,MONGODB_URI:uri,MONGODB_DB_NAME:'caresync_test',LOG_LEVEL:'error'})
  connection=await connect(settings)
  const store=connection.store
  const clinicId=randomUUID(),doctorId=randomUUID(),profileId=randomUUID()
  const at=new Date(Math.ceil((Date.now()+86400000)/1800000)*1800000)
  await store.clinics.insertOne({_id:clinicId,name:'Synthetic Clinic',address:'1 Test Street',
    city:'Test City',timeZone:'UTC',status:'active'})
  await store.users.insertOne({_id:doctorId,role:'DOCTOR',accountStatus:'active',
    normalizedEmail:'doctor-'+doctorId+'@example.test'})
  await store.doctors.insertOne({_id:profileId,userId:doctorId,professionalName:'Dr. Synthetic',
    biography:'Synthetic test profile',specialization:'Cardiology',verificationStatus:'verified',published:true,
    listing:{department:'Cardiology',clinicIds:[clinicId],modes:['in-person'],feeCents:5000,
      slots:[{at,mode:'in-person',reservation:{slotId:randomUUID(),clinicId}}],reviews:[]}})
  api=createApp(settings,store).listen(apiPort,'127.0.0.1')
  await once(api,'listening')
  web=spawn(process.execPath,[join('node_modules','next','dist','bin','next'),'dev','-H','127.0.0.1','-p',String(webPort)],
    {cwd:resolve('.'),env:{...process.env,NEXT_PUBLIC_API_URL:'http://127.0.0.1:'+apiPort+'/api'},
      windowsHide:true,stdio:['ignore','pipe','pipe']})
  await new Promise((resolve,reject)=>{
    let output=''
    const timer=setTimeout(()=>reject(Error('Client startup timed out')),60000)
    web.stdout.on('data',chunk=>{output+=chunk;if(output.includes('Ready')){clearTimeout(timer);resolve()}})
    web.on('exit',()=>{clearTimeout(timer);reject(Error('Client stopped'))})
  })
  stage='patient booking workflow'
  browser=await chromium.launch()
  const context=await browser.newContext()
  const page=await context.newPage()
  const email='patient-'+randomUUID()+'@example.test'
  const password='SyntheticAa'+randomBytes(24).toString('hex')
  await page.goto(origin+'/register')
  await page.locator('#fullName').fill('Synthetic Patient')
  await page.locator('#dob').fill('1990-01-01')
  await page.locator('#email').fill(email)
  await page.locator('#password').fill(password)
  await page.locator('#confirm').fill(password)
  await page.getByRole('button',{name:'Create Patient Account'}).click()
  await page.getByRole('status').getByText(/Account created/).waitFor()
  await page.goto(origin+'/login')
  await page.locator('#email').fill(email)
  await page.locator('#password').fill(password)
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await page.waitForURL('**/account')
  await page.goto(origin+'/specialists?q=Unmatched')
  await page.getByText('No specialists match your search').waitFor()
  await page.goto(origin+'/specialists?q=Cardiology&location=Test%20City')
  await page.getByText('Dr. Synthetic').waitFor()
  await page.getByText('View Profile',{exact:true}).click()
  stage='opening a second booking view'
  const stale=await page.context().newPage()
  await stale.goto(page.url())
  await stale.waitForLoadState('networkidle')
  await stale.locator('#visit-time').selectOption({index:1})
  let firstAttempt=true
  stage='simulated lost booking response'
  await page.route('**/api/appointments',async route=>{
    if(route.request().method()==='POST'&&firstAttempt){
      firstAttempt=false
      const response=await route.fetch()
      assert.equal(response.status(),201)
      // Simulate a lost response after the real Server commits the booking.
      await route.abort('failed')
    }else await route.continue()
  })
  await page.locator('#visit-time').selectOption({index:1})
  await page.getByRole('button',{name:'Confirm appointment'}).click()
  await page.getByRole('alert').getByText(/Unable to connect/).waitFor()
  assert.equal(await store.appointments.countDocuments({state:'confirmed'}),1)
  stage='booking retry'
  await page.getByRole('button',{name:'Confirm appointment'}).click()
  await page.getByText('Appointment confirmed').waitFor()
  assert.equal(await store.appointments.countDocuments({state:'confirmed'}),1)
  stage='stale booking conflict'
  await stale.getByRole('button',{name:'Confirm appointment'}).click()
  await stale.getByRole('alert').getByText(/conflicts with the current schedule/).waitFor()
  await stale.close()
  stage='appointment cancellation'
  await page.getByText('View appointments').click()
  await page.getByRole('button',{name:'Cancel appointment'}).click()
  await page.getByRole('button',{name:'Yes, cancel'}).click()
  await page.getByText('No upcoming appointments.').waitFor()
  await page.getByRole('button',{name:'Cancelled'}).click()
  await page.getByText('Dr. Synthetic').waitFor()
  assert.equal(await store.appointments.countDocuments({state:'cancelled'}),1)
  assert.equal(await store.events.countDocuments({type:'cancelled'}),1)
  console.log('PASS: live directory, booking, listing, cancellation and persistence')
}catch{
  console.error('FAIL during '+stage+'; isolated database retained at '+dir)
  process.exitCode=1
}finally{
  await browser?.close()
  await stop(web)
  if(api)await new Promise(r=>api.close(r))
  await connection?.close()
  await bootstrap?.close()
  await stop(mongo)
  console.log('Synthetic database directory retained at '+dir)
}
