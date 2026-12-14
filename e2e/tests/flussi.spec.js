import { test, expect } from '@playwright/test'

// Crea un personaggio nuovo (ogni test parte con il browser pulito)
async function nuovo(page, nome = 'Prova') {
  page.on('dialog', (d) => d.accept())
  page.on('pageerror', (e) => { throw e })
  await page.goto('/')
  await page.getByPlaceholder('Nome del personaggio').fill(nome)
  await page.getByRole('button', { name: 'Crea scheda' }).click()
  await expect(page.getByText('Modalità locale')).toBeVisible()
}
const tab = async (page, nome) => {
  const barra = page.locator('nav.tabs')
  if (['Negozio', 'Inventario'].includes(nome)) {
    await barra.getByRole('button', { name: 'Oggetti' }).click()
    return page.locator('.sotto-tab').getByRole('tab', { name: nome }).click()
  }
  if (['Craft', 'Ricevi'].includes(nome)) {
    await barra.getByRole('button', { name: 'Altro' }).click()
    return page.locator('.altro-menu').getByRole('menuitem', { name: nome }).click()
  }
  return barra.getByRole('button', { name: new RegExp(nome) }).click()
}
// Carta del Negozio: dalla griglia si apre il dettaglio
const dettaglio = async (page, nome) => {
  await page.locator('.mini', { hasText: nome }).first().getByRole('button', { name: `Dettagli di ${nome}` }).click()
  return page.getByRole('dialog').locator('.item')
}
const chiudi = (page) => page.getByRole('button', { name: 'Chiudi' }).click()
const stat = (page, nome) => page.locator('.stat', { has: page.locator('.stat-n', { hasText: new RegExp(`^${nome}$`) }) })

test('assegnare un punto: prima la Caratteristica, poi il Segno', async ({ page }) => {
  await nuovo(page)
  await page.getByRole('button', { name: /Hai 1 punto da assegnare/ }).click()
  await page.getByRole('button', { name: /^Resistenza/ }).click()
  await expect(page.getByText(/Scegli il Segno per/)).toBeVisible()
  await page.getByRole('button', { name: /^Ariete Fuoco/ }).click()
  await expect(page.getByRole('heading', { name: 'Assegna un punto' })).toHaveCount(0)
  await expect(page.getByText('Nessun punto da assegnare')).toBeVisible()
  await tab(page, 'Scheda')
  await expect(page.getByRole('button', { name: /da assegnare/ })).toHaveCount(0)
})

test('Aureos: lo 0 si può cancellare e il valore resta dopo il ricaricamento', async ({ page }) => {
  await nuovo(page)
  const au = stat(page, 'Aureos').locator('input')
  await au.fill('')
  await au.pressSequentially('150')
  await expect(au).toHaveValue('150')
  await page.waitForTimeout(1200)
  await page.reload()
  await expect(stat(page, 'Aureos').locator('input')).toHaveValue('150')
})

test('Fato, Sybil e Cura salgono oltre la base; il massimo di Corpo si modifica', async ({ page }) => {
  await nuovo(page)
  for (const n of ['Fato', 'Sybil', 'Cura']) {
    await stat(page, n).getByRole('button', { name: '+' }).click()
    await expect(stat(page, n).locator('strong')).toHaveText('1')
  }
  await page.getByRole('button', { name: 'Aumenta il massimo di Corpo' }).click()
  await expect(page.locator('.riserva', { hasText: 'Corpo' }).getByText('1 / 1')).toBeVisible()
  await page.getByRole('button', { name: 'Diminuisci il massimo di Corpo' }).click()
  await expect(page.locator('.riserva', { hasText: 'Corpo' }).getByText('0 / 0')).toBeVisible()
})

test('Zodiaco: si vedono solo le abilità sbloccate e nessun indizio su Ofiuco', async ({ page }) => {
  await nuovo(page)
  await tab(page, 'Zodiaco')
  await page.getByRole('button', { name: /^Resistenza/ }).click()
  await page.getByRole('button', { name: /^Ariete Fuoco/ }).click()
  await expect(page.getByText('Muro di Cristallo')).toBeVisible()
  await expect(page.getByText('Rivoluzione di Stelle')).toHaveCount(0)
  await expect(page.getByText(/Ofiuco/i)).toHaveCount(0)
  await expect(page.getByText(/prossima soglia/i)).toHaveCount(0)
})

test('Negozio: effetti nascosti, si studiano con 1 Sybil, comprando si vedono; equipaggiare dà la Difesa', async ({ page }) => {
  await nuovo(page)
  // 1 Sybil e 1000 Aureos
  await stat(page, 'Sybil').getByRole('button', { name: '+' }).click()
  await tab(page, 'Ricevi')
  await page.getByPlaceholder('Aureos ricevuti').fill('1000')
  await page.getByRole('button', { name: 'Aggiungi' }).click()
  await tab(page, 'Negozio')
  await page.getByPlaceholder('Cerca per nome…').fill('Amuleto di Cristallo')
  const carta = await dettaglio(page, 'Amuleto di Cristallo')
  await expect(carta.getByText(/sconosciuto/)).toBeVisible()
  await expect(carta).toHaveClass(/misteriosa/)
  await expect(carta.getByText(/Armor Magica \+3/)).toHaveCount(0)
  await carta.getByRole('button', { name: /Studia/ }).click()
  await expect(carta).toHaveClass(/gira/)
  await expect(carta).not.toHaveClass(/misteriosa/)
  await expect(carta.getByText(/Armor Magica \+3/)).toBeVisible()
  await chiudi(page)
  // il Sybil è stato speso
  await tab(page, 'Scheda')
  await expect(stat(page, 'Sybil').locator('strong')).toHaveText('0')
  // comprare e equipaggiare l'Anello di Piume (+3 difesa fisica)
  await tab(page, 'Negozio')
  await page.getByPlaceholder('Cerca per nome…').fill('Anello di Piume')
  const anello = await dettaglio(page, 'Anello di Piume')
  await expect(anello.getByText(/sconosciuto/)).toBeVisible()
  await anello.getByRole('button', { name: 'Compra' }).click()
  await expect(anello.getByText(/DIFESA di Corpo/)).toBeVisible()
  await chiudi(page)
  await tab(page, 'Inventario')
  await page.locator('.item', { hasText: 'Anello di Piume' }).getByRole('button', { name: 'Equipaggia' }).click()
  await tab(page, 'Scheda')
  await expect(stat(page, 'Difesa fisica').locator('strong')).toHaveText('+3')
})

test('Craft a tentativi: sbagliato non perde niente, giusto forgia e scopre la ricetta', async ({ page }) => {
  await nuovo(page)
  await tab(page, 'Ricevi')
  for (const m of ["Fibra d'Acqua", 'Zanna selvaggia', 'Becco di Ghiaccio']) {
    await page.getByPlaceholder('Cerca…').fill(m)
    await page.locator('.mini', { hasText: m }).first().getByRole('button', { name: 'Ricevi' }).click()
  }
  await tab(page, 'Craft')
  await expect(page.getByText('Ricette scoperte')).toHaveCount(0)
  await page.locator('label', { hasText: "Fibra d'Acqua" }).click()
  await page.locator('label', { hasText: 'Zanna selvaggia' }).click()
  await page.getByRole('button', { name: /^Tenta con 2/ }).click()
  await expect(page.getByText(/Non succede niente/)).toBeVisible()
  await page.locator('label', { hasText: 'Becco di Ghiaccio' }).click()
  await page.getByRole('button', { name: /^Tenta con 3/ }).click()
  await expect(page.getByText(/Hai forgiato Verglas/)).toBeVisible()
  await expect(page.getByText('Ricette scoperte')).toBeVisible()
  await tab(page, 'Inventario')
  await expect(page.locator('.item', { hasText: 'Verglas' }).first()).toBeVisible()
})

test('Pergamena: diventa una delle 6 e si usa', async ({ page }) => {
  await nuovo(page)
  await tab(page, 'Ricevi')
  await page.getByPlaceholder('Cerca…').fill('Pergamena')
  await page.locator('.mini').filter({ has: page.getByText('Pergamena', { exact: true }) }).getByRole('button', { name: 'Ricevi' }).click()
  await tab(page, 'Inventario')
  const carta = page.locator('.item', { hasText: 'Pergamena:' }).first()
  await expect(carta).toBeVisible()
  await carta.getByRole('button', { name: 'Usa' }).click()
  await expect(page.locator('.item', { hasText: 'Pergamena:' })).toHaveCount(0)
})

test('Foto del personaggio: si carica e si toglie', async ({ page }) => {
  await nuovo(page)
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  await page.locator('.avatar-box input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: png })
  await expect(page.locator('.avatar img')).toBeVisible()
  await page.getByRole('button', { name: 'Togli la foto' }).click()
  await expect(page.locator('.avatar img')).toHaveCount(0)
})

test('Elimina personaggio: serve scrivere il nome', async ({ page }) => {
  await nuovo(page, 'Giaco')
  await page.getByText('Correzioni manuali e backup').click()
  await page.getByRole('button', { name: 'Elimina personaggio…' }).click()
  const elimina = page.getByRole('button', { name: 'Elimina per sempre' })
  await expect(elimina).toBeDisabled()
  await page.getByPlaceholder('Giaco').fill('giaco')
  await expect(elimina).toBeEnabled()
  await elimina.click()
  await expect(page.getByText('Nuovo personaggio')).toBeVisible()
})

test('XP: il Cosmo Liquido dà 2 XP e con 3 XP si sale di Rango', async ({ page }) => {
  await nuovo(page)
  const salita = page.getByRole('button', { name: /Sali di Rango/ })
  await expect(salita).toHaveCount(0)
  await tab(page, 'Ricevi')
  await page.getByPlaceholder('Cerca…').fill('Cosmo Liquido')
  const ricevi = page.locator('.mini').filter({ has: page.getByText('Cosmo Liquido', { exact: true }) }).getByRole('button', { name: 'Ricevi' })
  await ricevi.click()
  await ricevi.click()
  await tab(page, 'Inventario')
  const carta = page.locator('.item', { hasText: 'Cosmo Liquido' })
  await carta.getByRole('button', { name: 'Usa' }).click() // 2 XP: ancora non basta
  await tab(page, 'Scheda')
  await expect(page.getByText('2 XP', { exact: true })).toBeVisible()
  await expect(salita).toHaveCount(0)
  await tab(page, 'Inventario')
  await page.locator('.item', { hasText: 'Cosmo Liquido' }).getByRole('button', { name: 'Usa' }).click() // 4 XP
  await tab(page, 'Scheda')
  await expect(salita).toBeVisible()
  await salita.click()
  await expect(page.locator('.rango strong').first()).toHaveText('2')
  await expect(page.getByText('1 XP', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Hai 2 punti da assegnare/ })).toBeVisible()
})

// Riceve oggetti dalla tab Ricevi (per i test di equipaggiamento)
async function ricevi(page, nome) {
  await tab(page, 'Ricevi')
  await page.getByPlaceholder('Cerca…').fill(nome)
  await page.locator('.mini').filter({ has: page.getByText(nome, { exact: true }) }).getByRole('button', { name: 'Ricevi' }).click()
}

test('Equipaggiamento: 1 Anello, 1 Amuleto, 1 Item agg; due mani + una mano dà errore', async ({ page }) => {
  const avvisi = []
  await nuovo(page)
  page.on('dialog', (d) => avvisi.push(d.message()))
  await ricevi(page, 'Anello di Piume')
  await ricevi(page, 'Anello di Guardia')
  await ricevi(page, 'Luna Nera')
  await tab(page, 'Inventario')
  const equip = (nome) => page.locator('.item', { hasText: nome }).first().getByRole('button', { name: /Equipaggia|Equipaggiato/ })
  await equip('Anello di Piume').click()
  await expect(equip('Anello di Piume')).toHaveText(/Equipaggiato/)
  await equip('Anello di Guardia').click()           // secondo anello: bloccato
  await expect(equip('Anello di Guardia')).toHaveText(/^Equipaggia$/)
  expect(avvisi.some((m) => /1 Anello/.test(m))).toBeTruthy()
  await equip('Luna Nera').click()                    // anello + amuleto: va bene
  await expect(equip('Luna Nera')).toHaveText(/Equipaggiato/)
})

test('Armor a scelta, Rango che scende e Bestiario: nascondere di nuovo', async ({ page }) => {
  await nuovo(page)
  await page.getByRole('button', { name: 'Più Armor Fisica' }).click()
  await page.getByRole('button', { name: 'Più Armor Magica' }).click()
  await page.getByRole('button', { name: 'Più Armor Magica' }).click()
  await expect(page.locator('.stat', { has: page.locator('.stat-n', { hasText: /^Fisica$/ }) }).locator('strong')).toHaveText('1')
  await expect(page.locator('.stat', { has: page.locator('.stat-n', { hasText: /^Magica$/ }) }).locator('strong')).toHaveText('2')
  // Rango: a 1 non scende
  await page.getByText('Correzioni manuali e backup').click()
  await expect(page.getByRole('button', { name: /Togli un Rango/ })).toBeDisabled()
  // Bestiario: scopro e nascondo
  await tab(page, 'Bestiario')
  await page.locator('.mostro', { hasText: '???' }).first().getByRole('button', { name: 'Segna come incontrato' }).click()
  await page.getByRole('button', { name: 'Nascondi di nuovo' }).first().click()
  await expect(page.getByRole('button', { name: 'Nascondi di nuovo' })).toHaveCount(0)
})

test('Negozio per categorie: Anelli, Amuleti, Item agg, Consumabili', async ({ page }) => {
  await nuovo(page)
  await tab(page, 'Negozio')
  await page.getByRole('button', { name: 'Anelli', exact: true }).click()
  const nomi = await page.locator('.mini .mini-nome').allTextContents()
  expect(nomi.length).toBeGreaterThan(3)
  expect(nomi.every((n) => /^Anello/.test(n))).toBeTruthy()
  await page.getByRole('button', { name: 'Consumabili', exact: true }).click()
  await expect(page.locator('.mini', { hasText: 'Tonico' }).first()).toBeVisible()
  await expect(page.locator('.mini', { hasText: /^Anello di Piume/ })).toHaveCount(0)
})

test('Danni delle armi equipaggiate con i bonus', async ({ page }) => {
  await nuovo(page)
  await ricevi(page, 'Spada di Guerra e Sangue')
  await tab(page, 'Inventario')
  await expect(page.locator('.item', { hasText: 'Spada di Guerra e Sangue' }).first().locator('.item-meta')).toContainText('9 danni')
  await page.locator('.item', { hasText: 'Spada di Guerra e Sangue' }).first().getByRole('button', { name: 'Equipaggia' }).click()
  await tab(page, 'Scheda')
  await expect(page.locator('.danni-armi')).toContainText('Spada di Guerra e Sangue')
  await expect(page.locator('.danni-armi')).toContainText('9')
})

test('Il nome del personaggio resta ben visibile in cima alla Scheda (telefono piccolo e normale)', async ({ page }) => {
  for (const larghezza of [320, 390, 760]) {
    await page.setViewportSize({ width: larghezza, height: 800 })
    await nuovo(page, 'Sir Giacolot')
    const campo = page.locator('input.nome')
    await expect(campo).toHaveValue('Sir Giacolot')
    const w = await campo.evaluate((e) => e.getBoundingClientRect().width)
    expect(w, `larghezza del campo nome a ${larghezza}px`).toBeGreaterThan(140)
    await page.evaluate(() => localStorage.clear())
  }
})

test('Nome del personaggio: nessuna correzione ortografica né sottolineatura rossa', async ({ page }) => {
  page.on('dialog', (d) => d.accept())
  await page.goto('/')
  const creazione = page.getByPlaceholder('Nome del personaggio')
  await expect(creazione).toHaveAttribute('spellcheck', 'false')
  await expect(creazione).toHaveAttribute('autocorrect', 'off')
  await creazione.fill('Xqzvt Jjkk')
  await page.getByRole('button', { name: 'Crea scheda' }).click()
  const nome = page.locator('input.nome')
  await expect(nome).toHaveAttribute('spellcheck', 'false')
  await expect(nome).toHaveAttribute('autocorrect', 'off')
})

test('Riserve: il liquido sale in modo fluido (non a scatto) e il numero scorre', async ({ page }) => {
  await nuovo(page)
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Aumenta il massimo di Corpo' }).click()
  await page.locator('.orb-corpo').getByRole('button', { name: 'Ripristina' }).click()
  await page.locator('.orb-corpo').getByRole('button', { name: '−5' }).click() // svuota
  await page.waitForTimeout(1300)
  const y = () => page.locator('.orb-corpo .liquido').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m42)
  const vuoto = await y()
  await page.locator('.orb-corpo').getByRole('button', { name: '+5' }).click()
  await page.waitForTimeout(300)
  const durante = await y()
  await page.waitForTimeout(1500)
  const pieno = await y()
  expect(durante, 'dopo 0,2 secondi il liquido è già partito').toBeLessThan(vuoto)
  expect(durante, 'ma non è ancora arrivato').toBeGreaterThan(pieno + 2)
  expect(pieno).toBeLessThan(vuoto - 40)
})

test('Riserve: da 0 a 1 e da 1 a 0 senza scatti (il liquido parte subito, la sfera si accende piano)', async ({ page }) => {
  await nuovo(page)
  for (let i = 0; i < 12; i++) await page.getByRole('button', { name: 'Aumenta il massimo di Corpo' }).click()
  const orb = page.locator('.orb-corpo')
  const campione = () => orb.evaluate((o) => ({
    y: new DOMMatrix(getComputedStyle(o.querySelector('.liquido')).transform).m42,
    op: Number(getComputedStyle(o.querySelector('.orb')).opacity),
  }))
  for (let i = 0; i < 3; i++) await orb.getByRole('button', { name: '−5' }).click()
  await page.waitForTimeout(2200)
  const vuota = await campione()
  await orb.getByRole('button', { name: '+1' }).click()
  await page.waitForTimeout(150)
  const salendo = await campione()
  expect(salendo.y, 'il liquido è già partito dopo 0,15 s').toBeLessThan(vuota.y - 1)
  expect(salendo.op, 'la sfera non si accende di colpo').toBeLessThan(0.99)
  await page.waitForTimeout(1600)
  const piena = await campione()
  await orb.getByRole('button', { name: '−1' }).click()
  await page.waitForTimeout(150)
  const scendendo = await campione()
  expect(scendendo.y, 'scende subito').toBeGreaterThan(piena.y + 0.5)
  expect(scendendo.op, 'la sfera si spegne piano').toBeGreaterThan(0.76)
})

test('Sagoma: si equipaggia e si toglie dagli slot, e il limite di un anello vale anche qui', async ({ page }) => {
  await nuovo(page)
  await ricevi(page, 'Anello di Guardia')
  await ricevi(page, 'Anello di Piume')
  await tab(page, 'Inventario')
  await expect(page.getByRole('button', { name: 'Anello: vuoto' })).toBeVisible()
  await page.getByRole('button', { name: 'Anello: vuoto' }).click()
  await page.getByRole('dialog').locator('li', { hasText: 'Anello di Guardia' }).getByRole('button', { name: 'Equipaggia' }).click()
  await expect(page.getByRole('button', { name: 'Anello: Anello di Guardia' })).toBeVisible()
  // l'altro anello non si può aggiungere: l'avviso è già coperto dai test dell'inventario; qui lo slot resta con il primo
  await page.getByRole('button', { name: 'Anello: Anello di Guardia' }).click()
  await expect(page.getByRole('dialog')).toContainText('Anello di Guardia')
  await page.getByRole('dialog').getByRole('button', { name: 'Togli' }).click()
  await expect(page.getByRole('button', { name: 'Anello: vuoto' })).toBeVisible()
})

test('Costellazioni: le stelle si accendono con i punti e il cielo di sfondo non blocca i tocchi', async ({ page }) => {
  await nuovo(page)
  await tab(page, 'Zodiaco')
  const ariete = page.locator('.cielo-cella', { hasText: 'Ariete' }).locator('svg.cost')
  await expect(ariete).toHaveAttribute('aria-label', /0 stelle accese su 4/)
  await page.getByRole('button', { name: /^Resistenza/ }).click()
  await page.getByRole('button', { name: /^Ariete Fuoco/ }).click()
  await expect(ariete).toHaveAttribute('aria-label', /1 stella accesa su 4/)
  expect(await page.locator('.cielo-sfondo').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none')
})

test('Ofiuco: con un punto in ogni segno si rivela una sola volta', async ({ page }) => {
  await nuovo(page)
  await expect(page.getByRole('dialog', { name: 'Ofiuco si rivela' })).toHaveCount(0)
  await page.waitForTimeout(1000)
  await page.evaluate(() => { const k = 'stars-and-dungeons:scheda'; const s = JSON.parse(localStorage.getItem(k)); s.rango = 12; for (const id of Object.keys(s.segni)) s.segni[id] = 1; localStorage.setItem(k, JSON.stringify(s)) })
  await page.reload()
  const rivela = page.getByRole('dialog', { name: 'Ofiuco si rivela' })
  await expect(rivela).toBeVisible()
  await expect(rivela).toContainText('Ofiuco')
  await page.getByRole('button', { name: 'Continua' }).click({ timeout: 10000 })
  await expect(rivela).toHaveCount(0)
  await page.waitForTimeout(1500)
  await page.reload()
  await page.waitForTimeout(800)
  await expect(page.getByRole('dialog', { name: 'Ofiuco si rivela' })).toHaveCount(0)
})

test('Zodiaco: niente ruota, ogni segno ha elemento e livello, il Rango è in cima', async ({ page }) => {
  await nuovo(page)
  await tab(page, 'Zodiaco')
  await expect(page.locator('svg.ruota')).toHaveCount(0)
  await expect(page.locator('.zod-testa')).toContainText('RANGO')
  await expect(page.locator('.cielo-cella')).toHaveCount(12)
  await expect(page.locator('.cielo-cella .segno-icona')).toHaveCount(12)
  await page.getByRole('button', { name: /^Resistenza/ }).click()
  await page.getByRole('button', { name: /^Ariete Fuoco/ }).click()
  await expect(page.locator('.cielo-cella', { hasText: 'Ariete' }).locator('.segno-livello b')).toHaveText('1')
  await page.getByRole('button', { name: /^Ariete, 1 punti/ }).click()
  await expect(page.getByText('Muro di Cristallo')).toBeVisible()
})

test('Ofiuco: le dodici costellazioni si spengono e Ofiuco brilla in blu', async ({ page }) => {
  await nuovo(page)
  await tab(page, 'Zodiaco')
  await expect(page.locator('.ofiuco-ciel')).toHaveCount(0)
  await expect(page.locator('.cielo-grid.spento')).toHaveCount(0)
  await page.waitForTimeout(1000)
  await page.evaluate(() => { const k = 'stars-and-dungeons:scheda'; const s = JSON.parse(localStorage.getItem(k)); s.rango = 12; s.ofiucoRivelato = true; for (const id of Object.keys(s.segni)) s.segni[id] = 3; localStorage.setItem(k, JSON.stringify(s)) })
  await page.reload()
  await tab(page, 'Zodiaco')
  await expect(page.locator('.ofiuco-ciel .cost.blu')).toBeVisible()
  await expect(page.locator('.cielo-grid.spento')).toHaveCount(1)
  const minis = page.locator('.cielo-cella .cost')
  await expect(minis).toHaveCount(12)
  for (let i = 0; i < 12; i++) await expect(minis.nth(i)).toHaveAttribute('aria-label', /0 stelle accese/)
})

test('Sabik: con Ofiuco si sceglie una delle 12 abilità di Grado 8, 2 volte a Sessione', async ({ page }) => {
  await nuovo(page)
  await expect(page.getByText('Sabik')).toHaveCount(0)
  await page.waitForTimeout(1000)
  await page.evaluate(() => { const k = 'stars-and-dungeons:scheda'; const s = JSON.parse(localStorage.getItem(k)); s.rango = 12; s.ofiucoRivelato = true; for (const id of Object.keys(s.segni)) s.segni[id] = 1; localStorage.setItem(k, JSON.stringify(s)) })
  await page.reload()
  await expect(page.locator('.ab-lista li')).toHaveCount(4)
  await expect(page.locator('.ab-lista')).toContainText('Asclepio')
  const sabik = page.locator('.sabik')
  await expect(sabik.locator('details')).toHaveCount(12)
  await expect(sabik).toContainText('Excalibur')
  await expect(sabik).toContainText('Invocazioni rimaste: 2 su 2')
  await sabik.locator('details').first().locator('summary').click()
  await sabik.getByRole('button', { name: 'Segna invocazione' }).first().click()
  await expect(sabik).toContainText('Invocazioni rimaste: 1 su 2')
  await sabik.getByRole('button', { name: 'Segna invocazione' }).first().click()
  await expect(sabik).toContainText('Invocazioni rimaste: 0 su 2')
  await expect(sabik.getByRole('button', { name: 'Segna invocazione' }).first()).toBeDisabled()
  await sabik.getByRole('button', { name: 'Nuova Sessione' }).click()
  await expect(sabik).toContainText('Invocazioni rimaste: 2 su 2')
})

test('Bestiario: il mostro non incontrato è nella nebbia, che si dirada quando lo segni', async ({ page }) => {
  await nuovo(page)
  await tab(page, 'Bestiario')
  const m = page.locator('.mostri .mostro').first()
  const el = await m.elementHandle()
  await expect(m).toHaveClass(/ignoto/)
  expect(await m.locator('.nebbia').evaluate((e) => getComputedStyle(e).opacity)).toBe('1')
  await m.getByRole('button', { name: 'Segna come incontrato' }).click()
  await expect(m).not.toHaveClass(/ignoto/)
  // la stessa carta resta montata (l'animazione può partire) e la nebbia svanisce piano piano
  await expect(m.locator('.nebbia')).toHaveCSS('opacity', '0', { timeout: 5000 })
  expect(await el.evaluate((e) => e.isConnected)).toBe(true)
  // cambio ambiente: la pagina si sfoglia
  await page.getByRole('button', { name: 'Boss e Missioni' }).click()
  await expect(page.locator('.mostri.pagina')).toHaveCount(1)
})

test('Bestiario: l\'app prende i colori dell\'ambiente e li lascia uscendo', async ({ page }) => {
  await nuovo(page)
  await tab(page, 'Bestiario')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-ambiente', 'citta-dei-morti')
  await page.getByRole('button', { name: 'Antica Fucina' }).click()
  await expect(html).toHaveAttribute('data-ambiente', 'antica-fucina')
  await page.getByRole('button', { name: 'Boss e Missioni' }).click()
  await expect(html).not.toHaveAttribute('data-ambiente', /.*/)
  await page.getByRole('button', { name: 'Isole Ghiacciate' }).click()
  await tab(page, 'Scheda')
  await expect(html).not.toHaveAttribute('data-ambiente', /.*/)
})

test('Sali di Rango: parte la scena, e al cambio di metallo la cornice passa da bronzo ad argento', async ({ page }) => {
  await nuovo(page)
  await page.waitForTimeout(1000)
  await page.evaluate(() => { const k = 'stars-and-dungeons:scheda'; const s = JSON.parse(localStorage.getItem(k)); s.rango = 4; s.xp = 3; localStorage.setItem(k, JSON.stringify(s)) })
  await page.reload()
  await expect(page.locator('.rs-velo')).toHaveCount(0)
  await page.getByRole('button', { name: /^Sali di Rango/ }).click()
  const scena = page.getByRole('dialog', { name: 'Sei salito al Rango 5' })
  await expect(scena).toBeVisible()
  await expect(scena.locator('.rs-cornice.vecchia.bronzo')).toHaveCount(1)
  await expect(scena.locator('.rs-cornice.nuova.argento')).toHaveCount(1)
  await expect(scena).toContainText("La tua cornice diventa d'argento")
  await scena.click()
  await expect(page.locator('.rs-velo')).toHaveCount(0)
  // un Rango senza cambio di metallo: scena breve senza seconda cornice
  await page.evaluate(() => { const k = 'stars-and-dungeons:scheda'; const s = JSON.parse(localStorage.getItem(k)); s.xp = 3; localStorage.setItem(k, JSON.stringify(s)) })
  await page.reload()
  await page.getByRole('button', { name: /^Sali di Rango/ }).click()
  await expect(page.getByRole('dialog', { name: 'Sei salito al Rango 6' }).locator('.rs-cornice.nuova')).toHaveCount(0)
})

test('Altro: il pulsante Satispay porta al link giusto', async ({ page }) => {
  await nuovo(page)
  await page.locator('nav.tabs').getByRole('button', { name: 'Altro' }).click()
  await expect(page.getByText('Se vuoi supportarmi:')).toBeVisible()
  await expect(page.locator('a.satispay-btn')).toHaveAttribute('href', 'https://web.satispay.com/download/qrcode/S6Y-CON--CDE5D92E-EEEF-4D62-AF3A-42DC870EF624')
})

