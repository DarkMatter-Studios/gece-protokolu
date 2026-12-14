export async function login(page,num='00125'){
  await page.fill('#student-name','Test Öğrencisi');
  await page.fill('#student-number',num);
  const btn=page.locator('#btn-login');
  if(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches)) await btn.tap();
  else await btn.click();
  await page.waitForSelector('body[data-screen="game"]',{timeout:15000});
}
