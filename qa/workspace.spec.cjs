const { test, expect } = require('@playwright/test')
const api = 'http://127.0.0.1:8011'
const paths = ['','warehouse','fleet','delivery','tasks','coordination','communication','failure-lab','scenario','analytics','logs','settings']
const button = (page,name) => page.getByRole('button',{name,exact:true})
const state = async request => (await request.get(api+'/api/simulation/state')).json()
const openRoute = async (page,path) => {
  await page.goto('/'+path)
  await expect(page.getByText('Live feed',{exact:true})).toBeAttached()
  await expect(page.locator('main')).not.toHaveText('Loading...')
}

test('tablet navigation keeps names beside icons and renders the overview scene',async({page})=>{
  await page.setViewportSize({width:774,height:732})
  await openRoute(page,'')
  await expect(page.locator('nav a span:visible')).toHaveCount(12)
  await expect(page.locator('nav a[aria-current=page] span')).toHaveText('Overview')
  await expect(page.locator('canvas')).toBeVisible()
  await expect(page.getByText('3D view stopped')).toHaveCount(0)
})

test('layout and accessible controls across all twelve routes', async ({page})=>{
  test.setTimeout(240000)
  const findings=new Set()
  page.on('pageerror',e=>findings.add(e.message))
  page.on('console',msg=>{ if(msg.type()==='error') findings.add(msg.text().slice(0,100)) })
  page.on('response',res=>{if(res.status()>=400) findings.add(res.status()+' '+res.url())})
  await openRoute(page,'settings')
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
  for(const theme of ['dark','light']){
    await page.getByRole('button',{name:new RegExp('^'+theme+'$','i')}).click()
    for(const path of paths){
      await page.locator('nav a[href="/'+path+'"]').click()
      await expect(page).toHaveURL('/'+path)
      await expect(page.locator('main')).not.toHaveText('Loading...')
      await expect(page.locator('main')).not.toBeEmpty()
      if(path==='analytics') await expect(page.locator('.recharts-wrapper').first()).toBeVisible()
      if(['','failure-lab','scenario'].includes(path)) await expect(page.locator('canvas').first()).toBeVisible()
      const problems=await page.evaluate(async()=>{
        const result=await axe.run(document,{runOnly:{type:'rule',values:[
          'color-contrast','button-name','link-name','select-name','label','aria-valid-attr-value','nested-interactive','duplicate-id-active'
        ].filter(id=>axe.getRules().some(r=>r.ruleId===id))}})
        return result.violations.map(v=>v.id+' '+v.nodes.length+' '+v.nodes.slice(0,3).map(n=>n.html.slice(0,75)+' '+n.failureSummary.slice(0,100)).join(' '))
      })
      for(const issue of problems) findings.add(theme+'/'+path+' '+issue)
      if(process.env.QA_SCREENSHOTS && theme==='dark'){
        await page.screenshot({path:require('node:path').join(process.env.QA_SCREENSHOTS,(path||'home')+'-route.png')})
      }
      for(const [width,height] of [[390,844],[768,1024],[1024,768],[1366,768],[1536,864],[1920,1080],[1440,900]]){
        await page.setViewportSize({width,height})
        const spills=await page.evaluate(()=>Array.from(document.querySelectorAll('header,main,main>div,body')).filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.tagName+':'+(el.scrollWidth-el.clientWidth)))
        if(spills.length) findings.add(path+' '+width+' '+spills.join(','))
      }
    }
  }
  for(const finding of findings) console.log('CHECK',finding)
  expect([...findings]).toEqual([])
})

test('simulation controls, failure recovery and communications',async({page,request})=>{
  await request.post(api+'/api/simulation/reset')
  await openRoute(page,'failure-lab')
  page.on('dialog',d=>d.accept())
  const mode=page.locator('header select')
  await mode.selectOption('CENTRALIZED')
  await expect.poll(async()=>(await state(request)).mode).toBe('CENTRALIZED')
  await button(page,'Fail primary controller').click()
  await button(page,'Activate backup').click()
  await mode.selectOption('DECENTRALIZED')
  await expect.poll(async()=>(await state(request)).mode).toBe('DECENTRALIZED')
  await page.getByLabel('Failure target').selectOption('AMR-02')
  await button(page,'Inject robot failure').click()
  await button(page,'Restore robot').click()
  await expect.poll(async()=>(await state(request)).robots[1].state).not.toBe('FAILED')
  for(const speed of [0.5,2,4,1]){
    await button(page,speed+'x').click()
    await expect.poll(async()=>(await state(request)).speed).toBe(speed)
  }
  await page.getByTitle('Pause simulation').click()
  await expect.poll(async()=>(await state(request)).paused).toBe(true)
  await page.getByTitle('Resume simulation').click()
  await expect.poll(async()=>(await state(request)).paused).toBe(false)
  await page.getByTitle('Restart simulation (decentralized)').click()
  await page.getByTitle('Robot activity notifications').click()
  await page.keyboard.press('Escape')
  await expect(page.getByTitle('Robot activity notifications')).toBeFocused()
  await page.locator('nav a[href="/communication"]').click()
  for(const name of ['offline','delayed','lossy','online']){
    const control=button(page,name).first()
    await control.click()
    await expect(control).toBeDisabled()
  }
})

test('scenario presets and live comparison',async({page,request})=>{
  await request.post(api+'/api/simulation/reset')
  await openRoute(page,'scenario')
  page.on('dialog',dialog=>dialog.accept())
  const rows=page.locator('.scenario-register section')
  await expect(rows).toHaveCount(4)
  for(const row of await rows.all()){
    await row.getByText('Start Simulation',{exact:true}).click()
    await expect(row).toHaveClass(/active-run/)
    await button(page,'Pause').click()
    await button(page,'Resume').click()
    await button(page,'Stop').click()
    await row.getByText('Reset Simulation',{exact:true}).click()
    await expect.poll(async()=>(await state(request)).tasks.length).toBe(0)
  }
})

test('fleet inspection, camera controls and saved display preferences',async({page})=>{
  await openRoute(page,'fleet')
  await button(page,'Refresh').click()
  await page.getByLabel('Sort robots').selectOption('battery')
  await page.getByPlaceholder('Filter by robot, state, task or link').fill('AMR-03')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await button(page,'AMR-03').click()
  await button(page,'Close').click()
  await button(page,'Robot Monitoring Center').click()
  await page.locator('[role="button"]').filter({hasText:'AMR-03'}).first().press('Space')
  await button(page,'Focus on map').click()
  await expect(button(page,'Inspect AMR-03')).toHaveAttribute('aria-pressed','true')
  await button(page,'3D warehouse').click()
  await expect(page.locator('canvas')).toBeVisible()
  await expect(page.getByText(/Initializing 3D/)).toHaveCount(0)
  await button(page,'Hide markers').click()
  await expect(page.locator('button[data-location]')).toHaveCount(0)
  await button(page,'Show markers').click()
  await expect(page.locator('button[data-location]')).toHaveCount(17)
  const mode=page.getByTitle('Camera mode')
  for(const title of ['Rotate left','Rotate right','Tilt up','Tilt down','Zoom in','Zoom out','Reset view']){
    await mode.selectOption('isometric')
    await page.getByTitle(title,{exact:true}).click()
    await expect(mode).toHaveValue('free')
  }
  await page.getByTitle('Auto 360° orbit',{exact:true}).click()
  await expect(mode).toHaveValue('cinematic')
  await page.getByTitle('Stop auto 360° orbit').click()
  await page.getByTitle('Follow selected robot').click()
  await expect(mode).toHaveValue('follow')
  await page.getByTitle('Exit tracking').click()
  await expect(mode).toHaveValue('free')
  await page.getByTitle('Fullscreen Warehouse').click()
  await button(page,'Exit full screen').click()
  await button(page,'Clear selection').click()
  await button(page,'Hide robot labels').click()
  await button(page,'Hide navigation routes').click()
  await page.goto('/settings')
  for(const label of ['Navigation paths','Robot labels']){
    await expect(page.getByLabel(label)).not.toBeChecked()
    await page.getByLabel(label).check()
  }
  await button(page,'Reset display preferences').click()
  await page.reload()
  await expect(page.getByLabel('Robot labels')).toBeChecked()
  await page.getByTitle('Collapse sidebar').click()
  await expect(page.locator('nav')).toHaveCount(0)
  await button(page,'Toggle navigation').click()
  await expect(page.locator('nav a')).toHaveCount(12)
})

test('task and delivery registers share filters, cancellation and stock',async({page,request})=>{
  await request.post(api+'/api/simulation/reset')
  page.on('dialog',d=>d.accept())
  for(const path of ['tasks','delivery']){
    await openRoute(page,'warehouse')
    const stock=async()=> (await state(request)).inventory.find(i=>i.item_id==='ITEM-001').available
    const before=await stock()
    await page.getByLabel('Inventory product').selectOption('ITEM-001')
    await page.getByLabel('Delivery destination').selectOption('DELIVERY-ZONE-02')
    await button(page,'Reset').click()
    await expect(button(page,'Confirm Delivery')).toBeDisabled()
    await button(page,'DELIVERY-ZONE-01').click()
    await page.getByLabel('Quantity').fill('2')
    await page.getByLabel('Priority').selectOption('4')
    await button(page,'Confirm Delivery').click()
    // Stock leaves the rack at pickup. Cancel while the robot is still approaching.
    await expect.poll(async()=> (await state(request)).tasks.at(-1)?.quantity).toBe(2)
    await button(page,'Stop tracking').click()
    await expect(button(page,'Stop tracking')).toBeDisabled()
    await page.getByTitle('Pause simulation').click()
    await expect.poll(async()=>(await state(request)).paused).toBe(true)
    expect(await stock()).toBe(before)
    await page.goto('/'+path)
    await button(page,'Refresh').click()
    await page.getByPlaceholder('Search task, cargo, robot or destination').fill('missing-task')
    await expect(page.locator('tbody')).not.toContainText('TASK-')
    await button(page,'Clear').click()
    await page.locator('tbody').getByRole('button',{name:'Cancel'}).first().click()
    await expect.poll(async()=> (await state(request)).tasks.at(-1)?.status).toBe('CANCELLED')
    await expect.poll(stock).toBe(before)
    await page.getByLabel('Task status').selectOption('CANCELLED')
    await expect(page.locator('tbody')).toContainText('CANCELLED')
    await page.getByTitle('Resume simulation').click()
  }
})
