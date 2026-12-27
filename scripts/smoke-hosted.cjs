const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const screenshotDir=process.env.STUDIO_SCREENSHOTS;
if(screenshotDir)fs.mkdirSync(screenshotDir,{recursive:true});
// GitHub is mocked: the real API limits anonymous requests from shared CI addresses.
const repositoryFiles={
    'clock/src/full.blade.php':'<x-trmnl::view size="{{ $size }}"><x-trmnl::layout><x-trmnl::title>{{ $config["city"] }} time</x-trmnl::title></x-trmnl::layout><x-trmnl::title-bar title="Wall clock" /></x-trmnl::view>',
    'clock/src/settings.yml':"---\nstrategy: polling\nstatic_data: ''\nname: Wall Clock\ncustom_fields:\n- keyname: city\n  name: City\n  default: Oslo\n",
    'weather/full.blade.php':'<h1>{{ $data["temp"] }} degrees</h1>',
    'weather/fixtures/sunny.json':'{"temp":21}',
    'old/full.liquid':'{{ liquid }}',
};
// The gallery is served from the test plugins in this checkout.
const path=require('node:path');
const testPlugins=path.join(__dirname,'..','tests','plugins');
const walk=directory=>fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(directory,entry.name)):[path.join(directory,entry.name)]);
const testGallery={version:1,plugins:['daily-brief','energy-dashboard'].map(name=>({path:'plugins/'+name,name,title:name==='daily-brief'?'Daily Brief':'Energy Dashboard',description:'Sample data only.',categories:['life'],author:'acme',
    icon:'plugins/'+name+'/icon.svg',thumbnail:'plugins/'+name+'/thumbnail.png',layouts:['full'],samples:2,
    files:walk(path.join(testPlugins,name)).map(file=>path.relative(path.join(testPlugins,name),file).split(path.sep).join('/')).map(file=>({name:file,path:'plugins/'+name+'/'+file,size:100}))}))};
function serveTestGallery(route){
    const headers={'access-control-allow-origin':'*'};
    const name=decodeURIComponent(new URL(route.request().url()).pathname).split('/').slice(4).join('/');
    if(name==='index.json')return route.fulfill({headers,json:testGallery});
    const file=path.join(testPlugins,name.replace(/^plugins\//,''));
    return name.startsWith('plugins/')&&fs.existsSync(file)?route.fulfill({headers,path:file}):route.fulfill({status:404,headers});
}
const startPlugin=(page,title)=>page.getByRole('dialog',{name:'Build better e-ink plugins'}).getByRole('button',{name:new RegExp('^'+title)}).click({timeout:90000});
async function openFromGitHub(browser){
    const context=await browser.newContext({acceptDownloads:true,viewport:{width:1360,height:850}});
    const headers={'access-control-allow-origin':'*'};
    await context.route('https://api.github.com/**',route=>route.request().url().includes('/acme/widgets/')
        ?route.fulfill({headers,json:{tree:Object.keys(repositoryFiles).map(path=>({type:'blob',mode:'100644',path,size:100}))}})
        :route.fulfill({status:404,headers,json:{}}));
    await context.route('https://raw.githubusercontent.com/**',route=>route.fulfill({headers,body:repositoryFiles[new URL(route.request().url()).pathname.split('/').slice(4).join('/')]}));
    const page=await context.newPage();
    page.on('pageerror',error=>console.error('Browser error:',error.message));
    // A share link goes straight to the picker, and imports nothing by itself.
    await page.goto('http://127.0.0.1:8080/?repo=acme/widgets',{waitUntil:'domcontentloaded'});
    const dialog=page.getByRole('dialog',{name:'Open from GitHub'});
    await dialog.getByText(/2 plugins in/).waitFor({timeout:90000});
    await dialog.getByText('1 Liquid plugin is not listed.',{exact:true}).waitFor();
    assert.ok(await dialog.getByRole('button',{name:'Open plugin',exact:true}).isDisabled());
    await dialog.getByRole('checkbox',{name:'Select all'}).check();
    if(screenshotDir)await page.screenshot({path:screenshotDir+'/open-from-github.png',animations:'disabled'});
    await dialog.getByRole('button',{name:'Open 2 plugins',exact:true}).click();
    await page.getByText(/Imported 2 plugins/).waitFor({timeout:90000});
    await page.getByRole('link',{name:'acme/widgets'}).waitFor();
    const preview=page.frameLocator('.screen iframe').first();
    await preview.getByText('Oslo time',{exact:true}).waitFor({timeout:90000});
    await preview.locator('.title_bar').getByText('Wall clock',{exact:true}).waitFor();
    if(screenshotDir)await page.screenshot({path:screenshotDir+'/community-plugin.png',animations:'disabled'});
    // The guided checklist follows what actually happens in the workbench.
    const checklist=page.getByRole('region',{name:'Your first plugin'});
    await page.getByRole('button',{name:/^Weather/}).click();
    await page.getByRole('group',{name:'Weather files'}).getByRole('button',{name:'Open full.blade.php',exact:true}).click();
    await preview.getByText('21 degrees',{exact:true}).waitFor({timeout:90000});
    await checklist.getByRole('button',{name:'Change the sample data',exact:true}).click();
    const editor=page.locator('.source-pane .cm-content');
    await editor.getByText('21').waitFor();
    await editor.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('{"temp":5}');
    await preview.getByText('5 degrees',{exact:true}).waitFor({timeout:90000});
    await checklist.getByRole('button',{name:'Change the sample data, done'}).waitFor();
    await checklist.getByRole('button',{name:'See all four layouts',exact:true}).click();
    assert.equal(await page.locator('.preview-tile').count(),4);
    await page.getByRole('button',{name:'Full screen',exact:true}).click();
    assert.equal(await page.locator('.preview-tile').count(),1);
    // Exporting offers to include the draft rather than silently leaving it out.
    await page.getByRole('button',{name:'Export plugin',exact:true}).click();
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Save and export',exact:true}).click()]);
    const zip=fs.readFileSync(await download.path());
    await page.getByText('Exported Weather.',{exact:true}).waitFor();
    await page.getByText('No unsaved files',{exact:true}).waitFor();
    await checklist.getByText('3 of 6',{exact:true}).waitFor();
    // Dropping a ZIP anywhere imports it, even over the code editor.
    const transfer=await page.evaluateHandle(bytes=>{const data=new DataTransfer();data.items.add(new File([new Uint8Array(bytes)],'dropped.zip',{type:'application/zip'}));return data;},[...zip]);
    await page.dispatchEvent('.source-pane','dragenter',{dataTransfer:transfer});
    await page.getByText('Drop a ZIP to import it',{exact:true}).waitFor();
    await page.dispatchEvent('.source-pane','drop',{dataTransfer:transfer});
    await page.getByText('Imported dropped.',{exact:true}).waitFor({timeout:90000});
    await preview.getByText('5 degrees',{exact:true}).waitFor({timeout:90000});
    // Where a plugin came from survives a rename and a reload.
    await page.getByRole('button',{name:'Actions for Weather',exact:true}).click();
    await page.getByRole('menuitem',{name:'Rename',exact:true}).click();
    await page.getByRole('textbox',{name:'Plugin name'}).fill('Forecast');
    await page.getByRole('button',{name:'Rename plugin',exact:true}).click();
    await page.getByText('Renamed to Forecast.',{exact:true}).waitFor({timeout:90000});
    await page.reload({waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Actions for Forecast',exact:true}).click({timeout:90000});
    assert.equal(await page.getByRole('menuitem',{name:'View on GitHub',exact:true}).getAttribute('href'),'https://github.com/acme/widgets/tree/HEAD/weather');
    await page.keyboard.press('Escape');
    // Save all covers drafts in files that are not open.
    for(const file of ['full.blade.php','shared.blade.php']){
        await page.getByRole('button',{name:'Actions for Forecast',exact:true}).waitFor();
        const group=page.getByRole('group',{name:'Forecast files'});
        if(!await group.count())await page.getByRole('button',{name:/^Forecast/}).click();
        await group.getByRole('button',{name:'Open '+file,exact:true}).click();
        await editor.click();
        await page.keyboard.press('Control+End');
        await page.keyboard.insertText('\n');
    }
    await page.getByText('2 unsaved files',{exact:true}).waitFor();
    await page.keyboard.press('Control+Shift+s');
    await page.getByText('Saved 2 files.',{exact:true}).waitFor({timeout:90000});
    // Problems are explained in the dialog.
    await page.getByRole('button',{name:'Open from GitHub',exact:true}).click();
    await dialog.getByRole('textbox',{name:'Repository'}).fill('acme/missing');
    await dialog.getByRole('button',{name:'Find plugins',exact:true}).click();
    await dialog.getByText(/Could not find acme\/missing.*private repository/).waitFor();
    await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Imported plugin overflows on a phone');
    await context.close();
    console.log('Hosted smoke: GitHub import, components, checklist, export, drop and save all passed.');
}
async function browserNavigation(browser){
    const context=await browser.newContext({viewport:{width:1360,height:850}});
    const headers={'access-control-allow-origin':'*'};
    let release;
    const held=new Promise(resolve=>{release=resolve;});
    await context.route('https://api.github.com/**',route=>route.fulfill({headers,json:{tree:Object.keys(repositoryFiles).map(path=>({type:'blob',mode:'100644',path,size:100}))}}));
    await context.route('https://raw.githubusercontent.com/**',async route=>{
        const path=new URL(route.request().url()).pathname.split('/').slice(4).join('/');
        if(path==='index.json'||path.startsWith('plugins/'))return serveTestGallery(route);
        await held;
        return route.fulfill({headers,body:repositoryFiles[path]});
    });
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const back=()=>page.evaluate(()=>history.back()),forward=()=>page.evaluate(()=>history.forward());
    const steps=()=>page.evaluate(()=>history.length);
    const at=(name,value)=>page.waitForFunction(([name,value])=>new URLSearchParams(location.search).get(name)===value,[name,value]);
    const current=name=>page.locator('.studio-file-tab.active').getByText(name,{exact:true}).waitFor();
    const start=page.getByRole('dialog',{name:'Build better e-ink plugins'}),gallery=page.getByRole('dialog',{name:'Plugin gallery'});
    await page.goto('http://127.0.0.1:8080/',{waitUntil:'domcontentloaded'});
    // Back from a screen opened on the start screen returns there.
    await start.getByRole('button',{name:'Plugin gallery',exact:true}).click({timeout:90000});
    await at('screen','gallery');
    await back();
    await gallery.waitFor({state:'detached'});
    await startPlugin(page,'Energy Dashboard');
    await page.getByText('Imported energy-dashboard.',{exact:true}).waitFor({timeout:90000});
    await page.getByRole('button',{name:'Help and getting started'}).click();
    await startPlugin(page,'Daily Brief');
    await page.getByText('Imported daily-brief.',{exact:true}).waitFor({timeout:90000});
    await at('screen',null);
    const files=page.getByRole('group',{name:'Daily Brief files'});
    const preview=page.locator('.screen iframe').first();
    await preview.waitFor({timeout:90000});
    // Rendering an edit must not add steps.
    const editor=page.locator('.source-pane .cm-content');
    const before=await steps();
    for(const text of ['one','two']){
        await editor.click();
        await page.keyboard.press('Control+Home');
        await page.keyboard.insertText('<p>'+text+'</p>');
        await page.frameLocator('.screen iframe').first().getByText(text,{exact:true}).waitFor({timeout:30000});
    }
    assert.equal(await steps(),before,'Preview renders add browser history');
    // Back and Forward follow the files, and drafts survive.
    await files.getByRole('button',{name:'Open empty.json',exact:true}).click();
    await current('empty.json');
    await at('sample','daily-brief/empty');
    await files.getByRole('button',{name:'Open settings.yml',exact:true}).click();
    await current('settings.yml');
    await back();
    await current('empty.json');
    await back();
    await current('full.blade.php');
    await at('sample','daily-brief/busy');
    await editor.getByText('two').waitFor();
    await forward();
    await current('empty.json');
    assert.match(await page.title(),/Daily Brief/);
    // Back closes a dialog and stays on the file; Forward does not reopen one that cannot be restored.
    await page.getByRole('button',{name:'Export plugin',exact:true}).click();
    const exporting=page.getByRole('dialog',{name:/^Export/});
    await exporting.waitFor();
    await back();
    await exporting.waitFor({state:'detached'});
    await current('empty.json');
    await forward();
    await page.waitForTimeout(300);
    assert.equal(await page.getByRole('dialog').count(),0);
    // A refresh keeps the gallery open; closing it does not leave the page.
    await page.getByRole('button',{name:'Plugin gallery',exact:true}).first().click();
    await at('screen','gallery');
    await page.reload({waitUntil:'domcontentloaded'});
    await gallery.getByRole('button',{name:'Cancel',exact:true}).click({timeout:90000});
    await at('screen',null);
    await current('empty.json');
    // A deleted plugin is passed over.
    await page.getByRole('button',{name:'Actions for Energy Dashboard',exact:true}).waitFor();
    await page.getByRole('button',{name:/^Energy Dashboard/}).click();
    await page.getByRole('group',{name:'Energy Dashboard files'}).getByRole('button',{name:'Open settings.yml',exact:true}).click();
    await page.waitForFunction(()=>location.search.includes('energy-dashboard%2Fsettings.yml'));
    await files.or(page.getByRole('button',{name:/^Daily Brief/})).first().waitFor();
    if(!await files.count())await page.getByRole('button',{name:/^Daily Brief/}).click();
    await files.getByRole('button',{name:'Open settings.yml',exact:true}).click();
    await page.waitForFunction(()=>location.search.includes('daily-brief%2Fsettings.yml'));
    await page.getByRole('button',{name:'Actions for Energy Dashboard',exact:true}).click();
    await page.getByRole('menuitem',{name:'Delete',exact:true}).click();
    await page.getByRole('button',{name:'Delete plugin',exact:true}).click();
    await page.getByText(/^Deleted /).waitFor({timeout:30000});
    await back();
    await current('empty.json');
    // A shared link keeps its address for a refresh, and Back waits for an import.
    await page.goto('http://127.0.0.1:8080/?repo=acme/widgets',{waitUntil:'domcontentloaded'});
    const repository=page.getByRole('dialog',{name:'Open from GitHub'});
    await repository.getByText(/2 plugins in/).waitFor({timeout:90000});
    await at('repo','acme/widgets');
    await repository.getByRole('button',{name:'Cancel',exact:true}).click();
    await at('repo',null);
    await page.getByRole('button',{name:'Open from GitHub',exact:true}).first().click();
    await repository.getByRole('textbox',{name:'Repository'}).fill('acme/widgets');
    await repository.getByRole('button',{name:'Find plugins',exact:true}).click();
    await repository.getByRole('checkbox',{name:/weather/}).check();
    await at('repo','acme/widgets');
    await repository.getByRole('button',{name:'Open plugin',exact:true}).click();
    await repository.getByRole('button',{name:'Opening…'}).waitFor();
    await back();
    await page.waitForTimeout(300);
    assert.equal(await repository.count(),1,'Back interrupted an import');
    release();
    await page.getByText('Imported weather.',{exact:true}).waitFor({timeout:90000});
    await at('sample','weather/sunny');
    await back();
    await page.waitForFunction(()=>location.search.includes('daily-brief'));
    // On a phone, Back closes the file drawer and returns from code to the preview.
    await page.setViewportSize({width:390,height:844});
    const nav=page.getByRole('navigation',{name:'Mobile workspace'});
    const showing=name=>nav.locator('[aria-pressed="true"]').getByText(name,{exact:true}).waitFor();
    if(await nav.getByRole('button',{name:'Preview'}).getAttribute('aria-pressed')!=='true')await nav.getByRole('button',{name:'Preview'}).click();
    await showing('Preview');
    await nav.getByRole('button',{name:'Files'}).click();
    const drawer=page.getByRole('heading',{name:'PLUGINS',exact:true});
    await drawer.waitFor();
    await back();
    await drawer.waitFor({state:'hidden'});
    await showing('Preview');
    await nav.getByRole('button',{name:'Code'}).click();
    await showing('Code');
    await page.reload({waitUntil:'domcontentloaded'});
    await nav.waitFor({timeout:90000});
    await showing('Code');
    await back();
    await showing('Preview');
    assert.deepEqual(errors,[]);
    await context.close();
    console.log('Hosted smoke: Back, Forward, refresh and shared links all passed.');
}
const icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10"/></svg>';
const galleryFiles={
    'plugins/family-calendar/full.blade.php':'<h1>{{ $data["title"] }}</h1>',
    'plugins/family-calendar/settings.yml':'name: Family Calendar\nstrategy: static\n',
    'plugins/family-calendar/icon.svg':icon,
    'plugins/family-calendar/fixtures/week.json':'{"title":"School inset day"}',
    'plugins/rail/full.blade.php':'<h1>Trains</h1>',
    'plugins/rail/fixtures/a.json':'{}',
};
const galleryPlugin=(name,title,description,categories,extra)=>({path:'plugins/'+name,name,title,description,categories,author:'acme',layouts:['full'],samples:1,...extra,
    files:Object.keys(galleryFiles).filter(path=>path.startsWith('plugins/'+name+'/')).map(path=>({path,name:path.split('/').slice(2).join('/'),size:50}))});
async function pluginGallery(browser){
    const context=await browser.newContext({acceptDownloads:true,viewport:{width:1360,height:850}});
    let online=false;
    await context.route('https://raw.githubusercontent.com/**',route=>{
        const headers={'access-control-allow-origin':'*'};
        const path=new URL(route.request().url()).pathname.split('/').slice(4).join('/');
        if(!online)return route.abort();
        if(path==='index.json')return route.fulfill({headers,json:{version:1,plugins:[
            galleryPlugin('family-calendar','Family Calendar','Events for the week.',['calendar'],{icon:'plugins/family-calendar/icon.svg'}),
            // A picture that no longer exists must not break the card.
            galleryPlugin('rail','Rail','Live trains.',['travel'],{thumbnail:'plugins/rail/thumbnail.png'})]}});
        return galleryFiles[path]===undefined?route.fulfill({status:404,headers}):route.fulfill({headers,contentType:path.endsWith('.svg')?'image/svg+xml':'text/plain',body:galleryFiles[path]});
    });
    const page=await context.newPage();
    page.on('pageerror',error=>console.error('Browser error:',error.message));
    await page.goto('http://127.0.0.1:8080/',{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Plugin gallery',exact:true}).first().click({timeout:90000});
    const gallery=page.getByRole('dialog',{name:'Plugin gallery'});
    await gallery.getByText(/Could not load the plugin gallery/).waitFor();
    online=true;
    await gallery.getByRole('button',{name:'Retry',exact:true}).click();
    await gallery.getByRole('checkbox',{name:'Rail',exact:true}).waitFor();
    assert.ok(await gallery.getByRole('button',{name:'Import plugin',exact:true}).isDisabled());
    await gallery.getByRole('button',{name:'Calendar',exact:true}).click();
    assert.equal(await gallery.getByRole('checkbox').count(),1);
    await gallery.getByRole('checkbox',{name:'Family Calendar',exact:true}).click();
    if(screenshotDir)await page.screenshot({path:screenshotDir+'/plugin-gallery.png',animations:'disabled'});
    await gallery.getByRole('button',{name:'Import plugin',exact:true}).click();
    await page.getByText('Imported family-calendar.',{exact:true}).waitFor({timeout:90000});
    const preview=page.frameLocator('.screen iframe').first();
    await preview.getByText('School inset day',{exact:true}).waitFor({timeout:90000});
    // Change the icon, take a thumbnail and describe the plugin.
    await page.getByRole('button',{name:'Actions for Family Calendar',exact:true}).click();
    await page.getByRole('menuitem',{name:'Icon and details',exact:true}).click();
    const details=page.getByRole('dialog',{name:'Icon and details'});
    await details.getByRole('textbox',{name:'Search icons'}).fill('train');
    await details.getByRole('button',{name:'Train',exact:true}).click();
    await details.getByRole('button',{name:'Use the preview',exact:true}).click();
    await details.getByRole('img',{name:'Current thumbnail'}).waitFor({timeout:30000});
    await details.getByRole('textbox',{name:'Description'}).fill('My week');
    if(screenshotDir)await page.screenshot({path:screenshotDir+'/icon-and-details.png',animations:'disabled'});
    await details.getByRole('button',{name:'Save',exact:true}).click();
    await page.getByText('Saved the icon and details.',{exact:true}).waitFor({timeout:90000});
    await page.reload({waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Actions for Family Calendar',exact:true}).click({timeout:90000});
    await page.getByRole('menuitem',{name:'Icon and details',exact:true}).click();
    await details.getByRole('img',{name:'Current thumbnail'}).waitFor();
    await page.waitForFunction(()=>[...document.querySelectorAll('textarea')].some(field=>field.value==='My week'));
    assert.ok(Buffer.from((await details.getByRole('img',{name:'Current icon'}).getAttribute('src')).split(',')[1],'base64').toString().includes('scale(1.25)'),'The picked icon should be saved');
    await details.getByRole('button',{name:'Cancel',exact:true}).click();
    await page.getByRole('button',{name:'Export plugin',exact:true}).click();
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download ZIP',exact:true}).click()]);
    const zip=fs.readFileSync(await download.path()).toString('latin1');
    for(const name of ['icon.svg','thumbnail.png'])assert.ok(zip.includes(name),name+' should be exported');
    // A new plugin gets the icon of its starter unless another is picked, and the dialog leads to the gallery.
    await page.getByRole('button',{name:'New plugin',exact:true}).click();
    const create=page.getByRole('dialog',{name:'New plugin'});
    await create.getByRole('radio',{name:'Weather',exact:true}).click();
    await create.getByText('Icon: Weather',{exact:true}).waitFor();
    await create.getByRole('button',{name:'Change icon',exact:true}).click();
    await create.getByRole('button',{name:'Moon',exact:true}).click();
    await create.getByRole('textbox',{name:'Plugin name'}).fill('Night sky');
    if(screenshotDir)await page.screenshot({path:screenshotDir+'/new-plugin.png',animations:'disabled'});
    await create.getByRole('button',{name:'Create plugin',exact:true}).click();
    await page.getByText('Created Night sky.',{exact:true}).waitFor({timeout:90000});
    assert.ok(await page.locator('header img.studio-plugin-icon').isVisible(),'A new plugin should have an icon');
    await page.getByRole('button',{name:'New plugin',exact:true}).click();
    await create.getByRole('button',{name:'Start from a gallery plugin instead',exact:true}).click();
    await gallery.getByText('In your workspace',{exact:true}).waitFor();
    await gallery.getByRole('button',{name:'Cancel',exact:true}).click();
    await page.getByRole('region',{name:'Your first plugin'}).getByRole('button',{name:'Add an icon and description, done'}).waitFor();
    await page.setViewportSize({width:390,height:844});
    await page.keyboard.press('Control+k');
    await page.getByRole('textbox',{name:'Search commands'}).fill('plugin gallery');
    await page.keyboard.press('Enter');
    await gallery.getByText('In your workspace',{exact:true}).waitFor();
    if(screenshotDir)await page.screenshot({path:screenshotDir+'/plugin-gallery-phone.png',animations:'disabled'});
    assert.ok(await gallery.evaluate(node=>node.scrollWidth<=node.clientWidth+1),'Gallery overflows on a phone');
    await context.close();
    console.log('Hosted smoke: plugin gallery, icon, thumbnail and details passed.');
}
(async()=>{
    const browser=await chromium.launch({headless:true});
    try {
        const page=await browser.newPage();
        page.on('pageerror',error=>console.error('Browser error:',error.message));
        await page.context().route('https://raw.githubusercontent.com/**',serveTestGallery);
        await page.goto('http://127.0.0.1:8080/',{waitUntil:'domcontentloaded'});
        // A new workspace is empty and leads to the gallery or a starter.
        const start=page.getByRole('dialog',{name:'Build better e-ink plugins'});
        await start.getByRole('button',{name:'See all 2 plugins',exact:true}).waitFor({timeout:90000});
        if(screenshotDir)await page.screenshot({path:screenshotDir+'/first-visit.png',animations:'disabled'});
        await start.getByRole('button',{name:'Guide me through it',exact:true}).click();
        await page.getByRole('dialog',{name:'New plugin'}).getByRole('button',{name:'Cancel',exact:true}).click();
        await page.getByRole('heading',{name:'No plugins yet',exact:true}).waitFor();
        if(screenshotDir)await page.screenshot({path:screenshotDir+'/empty-workspace.png',animations:'disabled'});
        await page.locator('.empty-content').getByRole('button',{name:'Plugin gallery',exact:true}).click();
        await page.getByRole('dialog',{name:'Plugin gallery'}).getByRole('button',{name:'Cancel',exact:true}).click();
        await page.getByRole('button',{name:'Open start screen',exact:true}).click();
        await startPlugin(page,'Daily Brief');
        await page.getByRole('heading',{name:'Editor',exact:true}).waitFor();
        const frame=page.locator('.screen iframe').first();
        await frame.waitFor({timeout:90000});
        await page.frameLocator('.screen iframe').first().getByText('Team catch-up',{exact:true}).waitFor({timeout:90000});
        await page.getByRole('button',{name:'Help and getting started'}).click();
        await page.getByRole('heading',{name:'Build better e-ink plugins'}).waitFor();
        await page.getByRole('dialog').getByRole('button',{name:/^Energy Dashboard/}).click();
        await page.frameLocator('.screen iframe').first().getByText('Energy overview',{exact:true}).waitFor({timeout:90000});
        assert.ok((await page.title()).includes('Lara Studio'));
        await page.getByRole('button',{name:'Display settings'}).click();
        await page.getByText('Device and diagnostics',{exact:true}).waitFor();
        await page.keyboard.press('Escape');
        await page.getByRole('button',{name:'Command palette'}).click();
        await page.getByRole('dialog').getByRole('textbox',{name:'Search commands'}).fill('search workspace');
        await page.keyboard.press('Enter');
        await page.getByRole('region',{name:'Search workspace'}).waitFor();
        await page.getByRole('textbox',{name:'Find text'}).fill('Energy overview');
        await page.getByText(/energy-dashboard\/full.blade.php:/).first().waitFor({timeout:90000});
        await page.getByRole('navigation',{name:'Studio activity'}).getByRole('button',{name:'Explorer',exact:true}).click();
        await page.getByRole('button',{name:'Code only',exact:true}).click();
        await page.locator('.preview-pane').waitFor({state:'hidden'});
        await page.getByRole('button',{name:'Workbench',exact:true}).click();
        await page.locator('.preview-pane').waitFor({state:'visible'});
        await page.getByRole('button',{name:'Open settings.yml',exact:true}).click();
        await page.getByRole('button',{name:'Switch to energy-dashboard/settings.yml',exact:true}).waitFor();
        if(!await page.getByRole('group',{name:'Daily Brief files'}).count())await page.getByRole('button',{name:/^Daily Brief/}).click();
        await page.getByRole('group',{name:'Daily Brief files'}).getByRole('button',{name:'Open full.blade.php',exact:true}).click();
        await page.frameLocator('.screen iframe').first().getByText('Team catch-up',{exact:true}).waitFor({timeout:90000});
        await page.getByRole('button',{name:'Switch to energy-dashboard/settings.yml',exact:true}).click();
        await page.frameLocator('.screen iframe').first().getByText('Energy overview',{exact:true}).waitFor({timeout:90000});
        await page.getByRole('button',{name:'Close daily-brief/full.blade.php',exact:true}).click();
        assert.equal(await page.getByRole('button',{name:'Switch to daily-brief/full.blade.php',exact:true}).count(),0);
        await page.getByRole('navigation',{name:'Studio activity'}).getByRole('button',{name:'Build tools',exact:true}).click();
        await page.getByRole('tab',{name:'Components',exact:true}).waitFor();
        await page.getByRole('region',{name:'Component library'}).waitFor();
        assert.ok(await page.getByRole('button',{name:'Insert at cursor'}).isDisabled(),'Non-Blade files must not accept components');
        await page.getByRole('button',{name:'Switch to energy-dashboard/full.blade.php',exact:true}).click();
        await page.getByRole('button',{name:'Insert at cursor'}).click();
        await page.getByRole('status').filter({hasText:'Inserted into full.blade.php'}).waitFor();
        await page.getByRole('button',{name:'Reset',exact:true}).click();
        await page.getByRole('tab',{name:'Assets',exact:true}).click();
        await page.getByRole('region',{name:'Asset manager'}).waitFor();
        await page.getByRole('tab',{name:'Data',exact:true}).click();
        await page.getByRole('region',{name:'JSON data explorer'}).waitFor();
        await page.getByRole('navigation',{name:'Studio activity'}).getByRole('button',{name:'Explorer',exact:true}).click();
        const panel=page.getByRole('region',{name:'Developer panel',exact:true});
        await panel.getByRole('tab',{name:/^Problems(?: \(\d+\))?$/}).click();
        await panel.getByRole('button',{name:'Validate plugin',exact:true}).waitFor();
        await page.locator('.source-pane').waitFor({state:'visible'});
        await panel.getByRole('tab',{name:'Output',exact:true}).click();
        await panel.getByText('Render output · current fixture',{exact:true}).waitFor();
        await panel.getByRole('textbox',{name:'Find in rendered HTML',exact:true}).fill('Energy overview');
        await panel.getByLabel('Rendered HTML source').getByText(/Energy overview/).waitFor();
        await panel.getByRole('button',{name:'Collapse developer panel',exact:true}).click();
        const debugEditor=page.locator('.source-pane .cm-content');
        await debugEditor.click();
        await page.keyboard.press('Control+End');
        await page.keyboard.insertText('\n{{ studio_missing_debug_function() }}');
        await panel.getByRole('tab',{name:/^Problems/}).click();
        const problems=panel.getByRole('tabpanel',{name:/^Problems/});
        await problems.getByText(/Call to undefined function studio_missing_debug_function/).waitFor({timeout:90000});
        await problems.getByRole('button',{name:'Show source context',exact:true}).click();
        await problems.locator('pre').getByText(/studio_missing_debug_function/).waitFor();
        await problems.getByRole('button',{name:'Go to line',exact:true}).click();
        await page.getByRole('button',{name:'Reset',exact:true}).click();
        await panel.getByRole('tab',{name:'Output',exact:true}).click();
        await panel.getByRole('tab',{name:'Transform',exact:true}).click();
        await panel.getByText('Transform playground',{exact:true}).waitFor();
        await page.getByRole('button',{name:'Test',exact:true}).click();
        await panel.getByRole('button',{name:'Run tests',exact:true}).waitFor();
        await panel.getByRole('button',{name:'Maximize developer panel',exact:true}).click();
        await page.locator('.source-pane').waitFor({state:'hidden'});
        await panel.getByRole('button',{name:'Restore developer panel',exact:true}).click();
        await panel.getByRole('separator',{name:'Developer panel height'}).focus();
        await page.keyboard.press('ArrowUp');
        assert.equal(await panel.getByRole('separator',{name:'Developer panel height'}).getAttribute('aria-valuenow'),'41');
        await panel.getByRole('button',{name:'Collapse developer panel',exact:true}).click();
        await page.locator('.source-pane').waitFor({state:'visible'});
        await page.getByRole('button',{name:'Zoom in',exact:true}).click();
        await page.locator('.preview-displays.canvas-zoomed').waitFor();
        await page.getByRole('button',{name:'Fit',exact:true}).click();
        await page.getByRole('button',{name:'Show rulers',exact:true}).click();
        await page.locator('.studio-rulers').waitFor();
        await page.getByRole('button',{name:'Show safe-area guides',exact:true}).click();
        await page.locator('.studio-safe-guide').waitFor();
        await page.getByRole('button',{name:'Inspect pixels',exact:true}).click();
        await page.getByRole('group',{name:'Inspect preview pixels; arrow keys move selection'}).waitFor({timeout:90000});
        await page.getByRole('group',{name:'Inspect preview pixels; arrow keys move selection'}).focus();
        await page.keyboard.press('ArrowRight');
        await page.locator('.studio-pixel-readout').waitFor();
        await page.getByText('Estimated ink coverage',{exact:true}).waitFor();
        await page.getByRole('button',{name:'Inspect pixels',exact:true}).click();
        await page.getByRole('combobox',{name:'Rendering'}).click();
        await page.getByRole('option',{name:'Original HTML',exact:true}).click();
        await page.getByRole('button',{name:'Show rulers',exact:true}).click();
        await page.getByRole('button',{name:'Show safe-area guides',exact:true}).click();
        await page.getByRole('button',{name:'More file actions',exact:true}).click();
        await page.getByRole('menuitem',{name:'Format',exact:true}).waitFor();
        await page.keyboard.press('Escape');
        await page.getByRole('menu').waitFor({state:'hidden'});
        await page.keyboard.press('Control+p');
        await page.getByRole('textbox',{name:'Find file',exact:true}).fill('energy-dashboard/settings.yml');
        await page.keyboard.press('Enter');
        await page.locator('button[aria-current="page"][aria-label="Switch to energy-dashboard/settings.yml"]').waitFor();
        await page.getByRole('dialog').waitFor({state:'hidden'});
        await page.keyboard.press('Alt+PageUp');
        await page.locator('button[aria-current="page"][aria-label="Switch to energy-dashboard/full.blade.php"]').waitFor();
        const settingsButton=page.getByRole('navigation',{name:'Studio activity'}).getByRole('button',{name:'Studio settings',exact:true});
        await settingsButton.click();
        await page.getByRole('radio',{name:'Paper Light',exact:true}).check();
        await page.getByRole('radio',{name:'Comfortable',exact:true}).check();
        await page.getByRole('button',{name:'Done',exact:true}).click();
        await page.locator('.density-comfortable').waitFor();
        if(screenshotDir)await page.screenshot({path:screenshotDir+'/desktop-paper-light.png',animations:'disabled'});
        await settingsButton.click();
        await page.getByRole('radio',{name:'Midnight Ink',exact:true}).check();
        await page.getByRole('radio',{name:'Compact',exact:true}).check();
        await page.getByRole('button',{name:'Done',exact:true}).click();
        if(screenshotDir)await page.screenshot({path:screenshotDir+'/desktop-midnight-ink.png',animations:'disabled'});
        await page.setViewportSize({width:1024,height:600});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Tablet page overflows horizontally');
        if(screenshotDir)await page.screenshot({path:screenshotDir+'/tablet.png',animations:'disabled'});
        // A separate viewport validates the compact controls and horizontal bounds.
        await page.setViewportSize({width:390,height:844});
        await page.getByRole('button',{name:'Display settings'}).click();
        await page.getByText('Device and diagnostics',{exact:true}).waitFor();
        await page.keyboard.press('Escape');
        await page.getByRole('navigation',{name:'Mobile workspace'}).getByRole('button',{name:'Code',exact:true}).click();
        await page.locator('.source-pane').waitFor({state:'visible'});
        if(screenshotDir)await page.screenshot({path:screenshotDir+'/mobile-code.png',animations:'disabled'});
        await page.getByRole('navigation',{name:'Mobile workspace'}).getByRole('button',{name:'Preview',exact:true}).click();
        await page.locator('.preview-pane').waitFor({state:'visible'});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile page overflows horizontally');
        if(screenshotDir)await page.screenshot({path:screenshotDir+'/mobile-preview.png',animations:'disabled'});
        await page.setViewportSize({width:320,height:568});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Small phone page overflows horizontally');
        await page.getByRole('navigation',{name:'Mobile workspace'}).getByRole('button',{name:'Files',exact:true}).click();
        await page.getByRole('combobox',{name:'Sidebar view'}).waitFor();
        await page.keyboard.press('Escape');
        await page.setViewportSize({width:390,height:844});
        // The active service worker must have completed its initial atomic cache.
        await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
        await page.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:90000});
        await page.getByRole('button',{name:'Display settings'}).click();
        await page.getByRole('combobox',{name:'Framework'}).click();
        await page.getByRole('option',{name:'TRMNL 3.4.7 · offline CSS',exact:true}).click();
        await page.keyboard.press('Escape');
        await page.getByText('Framework 3.4.7 CSS loaded · local bundle · runtime JS disabled',{exact:true}).waitFor({timeout:90000});
        const tools=page.getByRole('region',{name:'Developer panel',exact:true});
        await tools.getByRole('tab',{name:/^Problems/}).click();
        await tools.getByRole('tabpanel',{name:/^Problems/}).getByText(/Context: TRMNL 3.4.7/).waitFor();
        await tools.getByRole('tab',{name:'Test results',exact:true}).click();
        const tests=tools.getByRole('tabpanel',{name:'Test results',exact:true});
        await tests.getByText(/Context: TRMNL 3.4.7/).waitFor();
        for(const name of ['Empty payload','Missing fields','Null values','Long strings','Large arrays','API error payload'])await tests.getByRole('checkbox',{name,exact:true}).uncheck();
        await tests.getByRole('button',{name:'Run tests',exact:true}).click();
        await tests.getByText(/4 rendered successfully · 0 errors/).waitFor({timeout:90000});
        await tests.getByRole('button',{name:'Inspect',exact:true}).first().click();
        await tests.getByText(/Screenshot regression.*TRMNL 3.4.7/).waitFor();
        await tools.getByRole('button',{name:'Collapse developer panel',exact:true}).click();
        await page.context().setOffline(true);
        await page.reload({waitUntil:'domcontentloaded'});
        await page.frameLocator('.screen iframe').first().getByText('Energy overview',{exact:true}).waitFor({timeout:90000});
        await page.getByText('Framework 3.4.7 CSS loaded · local bundle · runtime JS disabled',{exact:true}).waitFor({timeout:90000});
        await page.context().setOffline(false);
        await page.setViewportSize({width:1280,height:720});
        await page.getByRole('navigation',{name:'Studio activity'}).getByRole('button',{name:'Build tools',exact:true}).click();
        await page.getByRole('tab',{name:'Components',exact:true}).click();
        const catalogue=page.getByRole('region',{name:'Component library'});
        await catalogue.getByRole('textbox',{name:'Search components'}).fill('Progress bar');
        await catalogue.getByRole('button',{name:'Progress bar',exact:true}).click();
        await catalogue.getByRole('textbox',{name:'Percent',exact:true}).fill('82');
        await catalogue.frameLocator('iframe[title="TRMNL component example"]').getByText('82%',{exact:true}).waitFor();
        await catalogue.getByRole('button',{name:'Insert at cursor',exact:true}).click();
        await page.getByRole('status').filter({hasText:'Inserted into full.blade.php'}).waitFor();
        await page.getByRole('button',{name:'Reset',exact:true}).click();
        const indexResponse=await page.evaluate(async()=>{const r=await fetch('framework/3.4.7/classes.json');return r.json();});
        assert.ok(indexResponse.classes.includes('md:value--large'));
        const editor=page.locator('.source-pane .cm-content');
        await editor.click();
        await page.keyboard.press('Control+End');
        await page.keyboard.insertText('\n<div class="md:value--lar');
        await page.keyboard.press('Control+Space');
        await page.locator('.cm-tooltip-autocomplete').getByText('md:value--large',{exact:true}).waitFor();
        await page.keyboard.press('Escape');
        await page.getByRole('button',{name:'Reset',exact:true}).click();
        // Run the pinned runtime offline. A deliberately narrow element must
        // actually change, while plugin scripts and event handlers never run.
        const originalTitle='A very long title that must fit inside this narrow area with an ellipsis';
        await editor.click();
        await page.keyboard.press('Control+End');
        await page.keyboard.insertText('\n<div class="layout layout--col"><div id="studio-runtime-probe" style="width:100px;max-width:100px"><span data-clamp="1" style="display:block;font:16px/20px Arial,sans-serif" onclick="document.body.setAttribute(\'data-plugin-script-ran\',\'yes\')">'+originalTitle+'</span></div></div><script>document.body.setAttribute("data-plugin-script-ran","yes")</script>');
        await page.context().setOffline(true);
        await page.getByRole('button',{name:'Display settings'}).click();
        await page.getByRole('button',{name:'Isolated framework runtime',exact:true}).click();
        await page.keyboard.press('Escape');
        await page.getByText('Framework 3.4.7 CSS loaded · local bundle · isolated runtime settled',{exact:true}).waitFor({timeout:90000}).catch(async error=>{console.error('Runtime diagnostics:',await page.locator('.preview-pane').innerText());throw error;});
        const rendered=page.frameLocator('.preview-pane .screen iframe').first();
        const probe=rendered.locator('#studio-runtime-probe span');
        await probe.waitFor();
        assert.equal(await rendered.locator('body').getAttribute('data-plugin-script-ran'),null);
        assert.equal(await rendered.locator('script').count(),0);
        assert.equal(await probe.getAttribute('onclick'),null);
        assert.ok((await probe.textContent()).length<originalTitle.length,'Clamp should shorten long text');
        await page.context().setOffline(false);
        await page.getByRole('button',{name:'Display settings'}).click();
        await page.getByRole('button',{name:'Isolated framework runtime',exact:true}).click();
        await page.keyboard.press('Escape');
        await page.getByRole('button',{name:'Reset',exact:true}).click();
        await openFromGitHub(browser);
        await pluginGallery(browser);
        await browserNavigation(browser);
        console.log('Hosted smoke: search, command palette, mobile controls and offline reload passed.');
        console.log('Hosted smoke: onboarding, example navigation and browser Blade rendering passed.');
    } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
